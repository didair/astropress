import type { AstroPressRequestContext } from '../context.js';

const maxPages = 1000;
/** Request headers are limited in size. What does not fit is read afterwards, as usual. */
const maxHeaderLength = 4000;

interface PageReads {
  /** Read since WordPress was last asked for the page. */
  current: Set<string>;
  /** Read in the period before that. */
  previous: Set<string>;
}

const pages = new Map<string, PageReads>();
const collecting = new WeakMap<AstroPressRequestContext, Set<string>>();

/**
 * Lists the REST paths a page's templates used before, to request them with the page.
 *
 * Paths that are no longer used disappear by themselves, because every call starts a new list.
 */
export function learnedPreloads(page: string): string[] {
  const reads = pages.get(page);

  if (!reads) return [];

  // Empty when another visitor's page is still being rendered. The previous list then still counts.
  if (reads.current.size > 0) {
    reads.previous = reads.current;
    reads.current = new Set();
  }

  let length = 2;
  return [...reads.previous].filter((path) => (length += path.length + 3) <= maxHeaderLength);
}

/** Starts noting what the page being rendered reads. */
export function collectReads(context: AstroPressRequestContext, page: string): void {
  const reads = pages.get(page) ?? { current: new Set<string>(), previous: new Set<string>() };

  // Moving the page to the end keeps the least recently visited one first.
  pages.delete(page);
  pages.set(page, reads);
  if (pages.size > maxPages) pages.delete(pages.keys().next().value!);

  collecting.set(context, reads.current);
}

export function noteRead(context: AstroPressRequestContext, path: string): void {
  collecting.get(context)?.add(path);
}
