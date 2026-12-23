const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const formContentType = /application\/x-www-form-urlencoded|multipart\/form-data|text\/plain/i;

/**
 * Recognizes forms that another website submits on behalf of a visitor.
 *
 * Astro has the same check, but compares with the address of its own internal listener or with
 * domains known at build time. A build has to run on any domain, so this one compares with the
 * address the visitor used.
 */
export function isCrossSiteForm(request: Request, publicUrl: string): boolean {
  const contentType = request.headers.get('content-type');

  if (safeMethods.has(request.method) || (contentType !== null && !formContentType.test(contentType))) {
    return false;
  }

  const origin = hostOf(request.headers.get('origin'));
  return origin === null || (origin !== hostOf(publicUrl) && origin !== request.headers.get('host'));
}

function hostOf(url: string | null): string | null {
  return url && URL.canParse(url) ? new URL(url).host : null;
}
