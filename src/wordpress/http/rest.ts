import { sharedCache } from '../cache/shared-cache.js';
import { getOptionalRequestContext, type AstroPressRequestContext } from '../context.js';
import { noteRead } from './learned-preloads.js';
import { findInternalEndpoint, getWordPressRequestBaseUrl, internalHeaders, requireInternalEndpoint } from './endpoint.js';
import { RequestBatcher } from './request-batcher.js';

export type RestQueryValue = string | number | boolean | null | undefined;

export interface RestResponse<T = unknown> {
  status: number;
  headers: Record<string, string>;
  body: T;
}

export interface PreloadedRestResponse extends RestResponse {
  path: string;
}

export class WordPressRestError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(path: string, status: number) {
    super(`WordPress REST request failed: ${status} for ${path}`);
    this.name = 'WordPressRestError';
    this.status = status;
    this.path = path;
  }
}

const maxBatchSize = 50;
const readers = new WeakMap<AstroPressRequestContext, RequestBatcher<string, RestResponse>>();

/**
 * Reads public WordPress REST data as an anonymous visitor.
 *
 * During a page request, reads made at the same moment share one WordPress request and
 * repeated reads are answered from memory. In production, results are also shared between
 * visitors until content changes. Data belonging to a visitor must not go through here.
 */
export async function readRest<T>(path: string, query: Record<string, RestQueryValue> = {}): Promise<RestResponse<T>> {
  const normalizedPath = normalizeRestPath(path, query);
  const context = getOptionalRequestContext();

  if (!context || !findInternalEndpoint()) {
    return fetchSingle(normalizedPath) as Promise<RestResponse<T>>;
  }

  noteRead(context, normalizedPath);
  const reader = readerFor(context);
  const cache = reader.has(normalizedPath) ? null : sharedCache();

  if (cache) {
    return cache.remember(`rest:${normalizedPath}`, async () => (
      structuredClone(await reader.load(normalizedPath)) as RestResponse<T>
    ), {
      canShare: ({ status }) => status === 200,
    });
  }

  const response = await reader.load(normalizedPath);
  // Callers may modify what they receive. Each one gets a copy, so they cannot affect each other.
  return structuredClone(response) as RestResponse<T>;
}

export async function readRestBody<T>(path: string, query: Record<string, RestQueryValue> = {}): Promise<T> {
  const response = await readRest<T>(path, query);

  if (response.status >= 400) {
    throw new WordPressRestError(path, response.status);
  }

  return response.body;
}

export function primeRest(context: AstroPressRequestContext, responses: PreloadedRestResponse[]): void {
  const reader = readerFor(context);

  for (const { path, ...response } of responses) {
    reader.prime(normalizeRestPath(path), response);
  }
}

/** Gives equal requests the same key, regardless of parameter order or a `/wp-json` prefix. */
export function normalizeRestPath(path: string, query: Record<string, RestQueryValue> = {}): string {
  const url = new URL(`/${path.replace(/^\/+/, '').replace(/^wp-json\//, '')}`, 'http://wordpress.internal');

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }

  url.searchParams.sort();
  return `${url.pathname}${url.search}`;
}

function readerFor(context: AstroPressRequestContext): RequestBatcher<string, RestResponse> {
  let reader = readers.get(context);

  if (!reader) {
    reader = new RequestBatcher({ dispatch: fetchBatch, keyOf: (path) => path, maxBatchSize });
    readers.set(context, reader);
  }

  return reader;
}

async function fetchBatch(paths: string[]): Promise<RestResponse[]> {
  const { origin, secret } = requireInternalEndpoint();
  const response = await fetch(`${origin}/index.php?rest_route=/astropress/v1/batch`, {
    method: 'POST',
    headers: { ...internalHeaders(secret), 'content-type': 'application/json' },
    body: JSON.stringify({ paths }),
  });

  if (!response.ok) {
    throw new WordPressRestError('/astropress/v1/batch', response.status);
  }

  return response.json() as Promise<RestResponse[]>;
}

/** Used outside page requests, for example by scripts or against an external WordPress. */
async function fetchSingle(path: string): Promise<RestResponse> {
  const response = await fetch(`${getWordPressRequestBaseUrl()}/wp-json${path}`);
  const isJson = response.headers.get('content-type')?.includes('json');

  return {
    status: response.status,
    headers: Object.fromEntries(response.headers),
    body: isJson ? await response.json() : null,
  };
}
