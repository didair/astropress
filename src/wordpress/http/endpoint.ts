export interface InternalEndpoint {
  /** Origin of the PHP listener, without a trailing slash. */
  origin: string;
  secret: string;
}

/** The PHP listener started by `astropress dev` or `astropress start`, when there is one. */
export function findInternalEndpoint(): InternalEndpoint | null {
  const origin = process.env.ASTROPRESS_PHP_URL;
  const secret = process.env.ASTROPRESS_INTERNAL_SECRET;

  return origin && secret ? { origin: origin.replace(/\/$/, ''), secret } : null;
}

export function requireInternalEndpoint(): InternalEndpoint {
  const endpoint = findInternalEndpoint();

  if (!endpoint) {
    throw new Error('WordPress is only available during AstroPress SSR. Start the site with `astropress dev` or `astropress start`.');
  }

  return endpoint;
}

export function getWordPressBaseUrl(): string {
  return (process.env.ASTROPRESS_PUBLIC_URL ?? process.env.WP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function getWordPressRequestBaseUrl(): string {
  return (process.env.ASTROPRESS_PROXY_INTERNAL_URL ?? getWordPressBaseUrl()).replace(/\/$/, '');
}

export function getWordPressApiBase(): string {
  return `${getWordPressBaseUrl()}/wp-json/wp/v2`;
}

export function getWordPressRequestApiBase(): string {
  return `${getWordPressRequestBaseUrl()}/wp-json/wp/v2`;
}

/** Headers that identify the runtime and make WordPress build public URLs. */
export function internalHeaders(secret: string): Record<string, string> {
  const url = new URL(getWordPressBaseUrl());
  const headers: Record<string, string> = {
    'x-astropress-internal-secret': secret,
    'x-forwarded-host': url.host,
    'x-forwarded-proto': url.protocol.replace(':', ''),
  };

  if (url.port) {
    headers['x-forwarded-port'] = url.port;
  }

  if (url.protocol === 'https:') {
    headers['x-forwarded-ssl'] = 'on';
  }

  return headers;
}
