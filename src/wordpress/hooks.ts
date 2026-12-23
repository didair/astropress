import { cacheSettings, sharedCache } from './cache/shared-cache.js';
import { getOptionalRequestContext, getRequestContext, type AstroPressRequestContext } from './context.js';
import { hasIdentityCookies, hasPersonalCookies } from './http/cookies.js';
import { RequestBatcher } from './http/request-batcher.js';
import type { WordPressDocument } from './page/document.js';
import { requestHooks } from './page/fetch-document.js';
import { currentDocument } from './page/load-page.js';
import type { TemplateContext } from './templates.js';

export interface HookRenderResult {
  hook: string;
  type: 'action';
  rendered: string;
  cached: boolean;
  cacheKey: string;
}

export interface HookFilterResult<T = unknown> {
  hook: string;
  type: 'filter';
  value: T;
  rendered: string;
  cached: boolean;
  cacheKey: string;
}

export interface HookOptions {
  args?: unknown[];
  cache?: boolean;
  ttl?: number;
}

export interface Hooks {
  action: (hook: string, options?: HookOptions) => Promise<HookRenderResult>;
  filter: <T = unknown>(hook: string, value: T, options?: HookOptions) => Promise<HookFilterResult<T>>;
}

export interface HookCall {
  type: 'action' | 'filter';
  hook: string;
  value?: unknown;
  args: unknown[];
}

export interface HookOutput {
  rendered: string;
  value?: unknown;
}

type HookBatcher = RequestBatcher<HookCall, HookOutput>;

const batchers = new WeakMap<AstroPressRequestContext, Map<string, HookBatcher>>();

export function createHooks(context: TemplateContext): Hooks {
  return {
    action: (hook, options = {}) => renderAction(context, hook, options),
    filter: (hook, value, options = {}) => applyFilter(context, hook, value, options),
  };
}

/**
 * Renders a WordPress action for a page.
 *
 * `wp_head`, `wp_body_open`, `wp_footer` and the actions in `wordpress.hooks.capture` were
 * already rendered with the page. Other actions run in one extra WordPress request, which is
 * shared by all hooks called at the same moment.
 */
export async function renderAction(
  context: TemplateContext,
  hook: string,
  options: HookOptions = {},
): Promise<HookRenderResult> {
  const args = options.args ?? [];
  const cacheKey = createCacheKey('action', hook, context, undefined, args);
  const document = currentDocument(getOptionalRequestContext(), context.path);
  const captured = document && args.length === 0 ? capturedAction(document, hook) : undefined;

  if (captured !== undefined) {
    return { hook, type: 'action', rendered: captured, cached: false, cacheKey };
  }

  const { output, cached } = await runHook(context, { type: 'action', hook, args }, cacheKey, options);
  return { hook, type: 'action', rendered: output.rendered, cached, cacheKey };
}

export async function applyFilter<T = unknown>(
  context: TemplateContext,
  hook: string,
  value: T,
  options: HookOptions = {},
): Promise<HookFilterResult<T>> {
  const args = options.args ?? [];
  const cacheKey = createCacheKey('filter', hook, context, value, args);
  const { output, cached } = await runHook(context, { type: 'filter', hook, value, args }, cacheKey, options);

  return { hook, type: 'filter', value: (output.value ?? value) as T, rendered: output.rendered, cached, cacheKey };
}

export function capturedAction(document: WordPressDocument, hook: string): string | undefined {
  switch (hook) {
    case 'wp_head':
      return document.head;
    case 'wp_body_open':
      return document.bodyOpen;
    case 'wp_footer':
      return document.footer;
    default:
      return Object.hasOwn(document.hooks, hook) ? document.hooks[hook] : undefined;
  }
}

async function runHook(context: TemplateContext, call: HookCall, cacheKey: string, options: HookOptions) {
  const request = getRequestContext();
  const cache = mayCache(options, request) ? sharedCache() : null;
  let cached = true;
  const load = () => {
    cached = false;
    return batcherFor(request, context.path || '/').load(call);
  };

  const output = cache
    ? await cache.remember(`hook:${cacheKey}`, load, { canShare: () => true, ttl: options.ttl ?? defaultTtl() })
    : await load();

  return { output, cached };
}

function defaultTtl(): number | undefined {
  return process.env.ASTROPRESS_HOOKS_CACHE_TTL ? Number(process.env.ASTROPRESS_HOOKS_CACHE_TTL) : undefined;
}

function batcherFor(request: AstroPressRequestContext, path: string): HookBatcher {
  const byPath = batchers.get(request) ?? new Map<string, HookBatcher>();
  batchers.set(request, byPath);

  let batcher = byPath.get(path);

  if (!batcher) {
    batcher = new RequestBatcher({
      dispatch: (calls) => fetchHooks(request, path, calls),
      keyOf: (call) => JSON.stringify(call),
    });
    byPath.set(path, batcher);
  }

  return batcher;
}

export async function fetchHooks(request: AstroPressRequestContext, path: string, calls: HookCall[]): Promise<HookOutput[]> {
  const response = await requestHooks(request, path, calls);

  if (!response.ok || !response.headers.has('x-astropress-document')) {
    const names = calls.map(({ hook }) => hook).join(', ');
    throw new Error(`WordPress hooks (${names}) failed for ${path}: ${response.status} ${response.statusText}`);
  }

  const { results } = await response.json() as { results: HookOutput[] };
  return results;
}

/** Output made for a signed-in visitor or a cart must never be served to anyone else. */
function mayCache(options: HookOptions, request: AstroPressRequestContext): boolean {
  return options.cache !== false
    && process.env.ASTROPRESS_HOOKS_CACHE !== '0'
    && !hasPersonalCookies(request.cookie)
    && !hasIdentityCookies(request.cookie, cacheSettings().bypassCookies);
}

function createCacheKey(
  type: 'action' | 'filter',
  hook: string,
  context: TemplateContext,
  value: unknown,
  args: unknown[],
): string {
  return JSON.stringify({ type, hook, context: context.cacheKey, value, args });
}
