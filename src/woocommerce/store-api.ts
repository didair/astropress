import { getWordPressBaseUrl } from '../wordpress/http/endpoint.js';
import { readRest, WordPressRestError, type RestQueryValue, type RestResponse } from '../wordpress/http/rest.js';
import type { QueryValue } from './types.js';

export const storeApiPath = '/wc/store/v1';

export function getWooCommerceStoreApiBase(): string {
  return `${getWordPressBaseUrl()}/wp-json${storeApiPath}`;
}

/** Reads public catalog data. Shares one WordPress request with other reads on the page. */
export async function readStore<T>(path: string, query: Record<string, QueryValue> = {}): Promise<RestResponse<T>> {
  const restPath = `${storeApiPath}/${path}`;
  const response = await readRest<T>(restPath, toRestQuery(query));

  if (response.status >= 400) {
    throw new WordPressRestError(restPath, response.status);
  }

  return response;
}

/** Translates `perPage` and arrays to the form the Store API expects. */
export function toRestQuery(query: Record<string, QueryValue>): Record<string, RestQueryValue> {
  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => [
      key === 'perPage' ? 'per_page' : key,
      Array.isArray(value) ? value.join(',') : value,
    ]),
  );
}
