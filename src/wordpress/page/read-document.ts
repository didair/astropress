import { cacheSettings, sharedCache } from '../cache/shared-cache.js';
import type { AstroPressRequestContext } from '../context.js';
import { hasIdentityCookies, hasPersonalCookies } from '../http/cookies.js';
import type { WordPressDocument } from './document.js';
import { fetchDocument, type DocumentResult } from './fetch-document.js';
import { learnedPreloads } from '../http/learned-preloads.js';

type StoredDocument =
  | { kind: 'public'; document: WordPressDocument; headers: Array<[string, string]> }
  /** WordPress marked the page as different per visitor, such as checkout. */
  | { kind: 'personal' };

/** Parameters added by ads and newsletters. They never change what WordPress shows. */
const trackingParameters = /^(utm_\w+|gclid|gbraid|wbraid|gad_\w+|fbclid|msclkid|ttclid|mc_cid|mc_eid|_gl)$/;

/**
 * Loads a page from the shared cache, or from WordPress.
 *
 * A page that will be shared is requested without anything about the visitor, so nothing
 * personal can end up in the cache. Guests with a cart also get shared pages, because the
 * cart itself is loaded separately.
 */
export async function readDocument(context: AstroPressRequestContext, path: string): Promise<DocumentResult> {
  const cache = sharedCache();

  // Without a shared cache, everything the page needs has to come from this request.
  if (!cache) {
    return fetchDocument(context, path, { preload: learnedPreloads(withoutTracking(path)) });
  }

  if (hasIdentityCookies(context.cookie, cacheSettings().bypassCookies)) {
    return fetchDocument(context, path);
  }

  const sharedPath = withoutTracking(path);
  const key = `page:${sharedPath}`;
  const hasCart = hasPersonalCookies(context.cookie);

  // Links with a query string may do something, such as confirming an address. They must run
  // once, for this visitor, so there is no trying the shared version first.
  if (sharedPath.includes('?') && (hasCart || sharedPath !== path)) {
    const stored = cache.get<StoredDocument>(key);
    return stored?.kind === 'public' ? toResult(stored) : fetchDocument(context, path);
  }

  let loaded: DocumentResult | undefined;
  const stored = await cache.remember<StoredDocument | null>(key, async () => {
    loaded = await fetchDocument(context, sharedPath, { anonymous: true, preload: learnedPreloads(sharedPath) });
    return toStored(loaded);
  }, { canShare: (value) => value !== null });

  if (stored?.kind === 'public') return toResult(stored);
  if (loaded && !(hasCart && dependsOnVisitor(loaded)) && !(loaded.kind === 'response' && sharedPath !== path)) {
    return loaded;
  }

  if (loaded?.kind === 'response') await loaded.response.body?.cancel();
  return fetchDocument(context, path);
}

function toStored(result: DocumentResult): StoredDocument | null {
  if (result.kind === 'response') return null;
  if (!result.isPublic) return { kind: 'personal' };
  if (result.document.status !== 200) return null;

  return { kind: 'public', document: { ...result.document, cart: null }, headers: [...result.headers] };
}

function toResult({ document, headers }: Extract<StoredDocument, { kind: 'public' }>): DocumentResult {
  return { kind: 'document', document, headers: new Headers(headers), isPublic: true };
}

/** An empty cart can cause a redirect, so those are not trusted for visitors with a cart. */
function dependsOnVisitor(result: DocumentResult): boolean {
  return result.kind === 'response' || !result.isPublic;
}

export function withoutTracking(path: string): string {
  const [pathname, query] = path.split('?', 2);

  if (!query) return path;

  const kept = query.split('&').filter((parameter) => !trackingParameters.test(parameter.split('=')[0]!));
  return kept.length > 0 ? `${pathname}?${kept.join('&')}` : pathname!;
}
