import type { AstroPressRequestContext } from '../context.js';
import { internalHeaders, requireInternalEndpoint } from '../http/endpoint.js';
import type { WordPressDocument } from './document.js';

export interface FetchDocumentOptions {
  /** Leaves out everything about the visitor, so the result can be shared. */
  anonymous?: boolean;
  /** REST paths to answer together with the page. */
  preload?: string[];
}

export type DocumentResult =
  | { kind: 'document'; document: WordPressDocument; headers: Headers; isPublic: boolean }
  /** WordPress answered by itself: a redirect, a feed, a sitemap or an error page. */
  | { kind: 'response'; response: Response };

const documentHeader = 'x-astropress-document';
const publicHeader = 'x-astropress-public';

/** Visitor headers that plugins may use to decide what to render. */
const forwardedRequestHeaders = ['cookie', 'user-agent', 'accept-language', 'referer', 'x-forwarded-for'];

/** Headers that describe the internal connection instead of the response itself. */
const connectionHeaders = ['connection', 'content-encoding', 'content-length', 'keep-alive', 'transfer-encoding'];

export async function fetchDocument(
  context: AstroPressRequestContext,
  path: string,
  options: FetchDocumentOptions = {},
): Promise<DocumentResult> {
  const visitorHeaders = options.anonymous ? new Headers() : context.headers;
  const response = await requestPage(visitorHeaders, path, 'document', {
    headers: options.preload?.length ? { 'x-astropress-preload': JSON.stringify(options.preload) } : {},
  });

  if (!response.headers.has(documentHeader)) {
    return { kind: 'response', response: toPublicResponse(response) };
  }

  const body = await response.json() as Omit<WordPressDocument, 'status'>;

  return {
    kind: 'document',
    document: { ...body, status: response.status },
    headers: response.headers,
    isPublic: response.headers.has(publicHeader),
  };
}

/** Runs hooks on a page URL, as the current visitor. */
export function requestHooks(context: AstroPressRequestContext, path: string, calls: unknown[]): Promise<Response> {
  return requestPage(context.headers, path, 'hooks', { body: { calls } });
}

/** Requests a page URL from WordPress, with Astro in the role of the theme. */
function requestPage(
  visitorHeaders: Headers,
  path: string,
  mode: 'document' | 'hooks',
  { body, headers: extraHeaders = {} }: { body?: unknown; headers?: Record<string, string> },
): Promise<Response> {
  const { origin, secret } = requireInternalEndpoint();
  const headers: Record<string, string> = {
    ...extraHeaders,
    ...internalHeaders(secret),
    'x-astropress-render': mode,
  };

  for (const name of forwardedRequestHeaders) {
    const value = visitorHeaders.get(name);
    if (value) headers[name] = value;
  }

  if (body !== undefined) {
    headers['content-type'] = 'application/json';
  }

  return fetch(`${origin}${toOriginPath(path)}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
}

/** Keeps the request on the WordPress origin, also for paths such as `//example.com`. */
function toOriginPath(path: string): string {
  return `/${path.replace(/^\/+/, '')}`;
}

function toPublicResponse(response: Response): Response {
  const headers = new Headers(response.headers);
  connectionHeaders.forEach((name) => headers.delete(name));

  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
