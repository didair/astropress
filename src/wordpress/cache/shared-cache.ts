import { readFileSync } from 'node:fs';
import { ContentCache } from './content-cache.js';

/** Passed from `astropress start` to the Astro process in `ASTROPRESS_CACHE_SETTINGS`. */
export interface ContentCacheSettings {
  ttl: number;
  staleFor: number;
  maxSize: number;
  bypassCookies: string[];
  /** File the PHP bridge writes to when content changes. */
  versionFile: string;
}

let settings: ContentCacheSettings | undefined;
let cache: ContentCache | undefined;

/** The cache shared by all visitors, or null when it is turned off. */
export function sharedCache(): ContentCache | null {
  if (process.env.ASTROPRESS_CACHE !== '1') return null;

  if (!cache) {
    const { ttl, staleFor, maxSize, versionFile } = cacheSettings();
    cache = new ContentCache({
      ttl,
      staleFor,
      maxBytes: maxSize * 1024 * 1024,
      readVersion: () => readVersion(versionFile),
    });
  }

  return cache;
}

export function cacheSettings(): ContentCacheSettings {
  settings ??= JSON.parse(process.env.ASTROPRESS_CACHE_SETTINGS ?? '{}') as ContentCacheSettings;
  return settings;
}

/** Reading a few bytes from a local file takes microseconds, and works across processes. */
function readVersion(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}
