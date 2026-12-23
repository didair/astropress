import {
  forwardResponseCookies,
  getRequestContext,
  type AstroPressAstroLike,
  type AstroPressRequestContext,
} from '../context.js';
import { primeAuthContext } from '../auth.js';
import { primeRest } from '../http/rest.js';
import type { WpResolvedRoute } from '../model/routes.js';
import type { WordPressDocument } from './document.js';
import type { DocumentResult } from './fetch-document.js';
import { collectReads } from '../http/learned-preloads.js';
import { readDocument, withoutTracking } from './read-document.js';

const maxRedirects = 3;
/** Response headers through which WordPress and its plugins control the page. */
const pageHeaders = ['cache-control', 'link', 'x-robots-tag'];

const pages = new WeakMap<AstroPressRequestContext, { path: string; document: WordPressDocument }>();

/**
 * Loads the current URL from WordPress and makes everything it returned available to the
 * other helpers, so menus, auth and captured hooks need no further requests.
 */
export async function loadWordPressPage(astro: AstroPressAstroLike): Promise<DocumentResult> {
  const context = getRequestContext(astro);
  const path = pathOf(context.url);
  const result = await readDocument(context, path);

  if (result.kind === 'document') {
    collectReads(context, withoutTracking(path));
    rememberPage(context, result.document);
    applyPageHeaders(context, result.headers);
  }

  return result;
}

/** The document of the page being rendered, or undefined when `path` is a different page. */
export function currentDocument(context: AstroPressRequestContext | null, path?: string): WordPressDocument | undefined {
  const page = context ? pages.get(context) : undefined;
  return page && (path === undefined || page.path === path) ? page.document : undefined;
}

/** Loads any URL of the site, following WordPress' own redirects. Null when there is no page. */
export async function loadDocumentAt(path: string, context: AstroPressRequestContext): Promise<WordPressDocument | null> {
  const current = currentDocument(context, path);
  if (current) return current;

  let nextPath = path;

  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const result = await readDocument(context, nextPath);

    if (result.kind === 'document') {
      if (nextPath === pathOf(context.url)) rememberPage(context, result.document);
      return result.document;
    }

    const location = result.response.headers.get('location');
    await result.response.body?.cancel();

    if (!location) return null;

    nextPath = pathOf(new URL(location, context.url));
  }

  return null;
}

/** Finds out what WordPress shows at a path, without rendering it. */
export async function resolveWordPressRoute(path: string): Promise<WpResolvedRoute | null> {
  const document = await loadDocumentAt(path || '/', getRequestContext());
  return document?.route ?? null;
}

function rememberPage(context: AstroPressRequestContext, document: WordPressDocument): void {
  pages.set(context, { path: pathOf(context.url), document });
  primeRest(context, document.preload);
  primeAuthContext(context, document.auth);
}

function applyPageHeaders(context: AstroPressRequestContext, headers: Headers): void {
  forwardResponseCookies(new Response(null, { headers }), context);

  for (const name of pageHeaders) {
    const value = headers.get(name);
    if (value) context.responseHeaders.set(name, value);
  }
}

function pathOf(url: URL): string {
  return `${url.pathname}${url.search}`;
}
