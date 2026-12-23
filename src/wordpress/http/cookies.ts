export const wooCartTokenCookie = 'astropress_woocommerce_cart_token';

/** Cookies that tie a response to one visitor, which makes it unsafe to share. */
const personalCookies = /(?:^|;\s*)(?:wordpress_logged_in_|wp_woocommerce_session_|wp-postpass_|astropress_woocommerce_cart_token)/;

export function hasPersonalCookies(header: string): boolean {
  return personalCookies.test(header);
}

/** Cookies of visitors who may see other content than everyone else. */
export function hasIdentityCookies(header: string, additionalPrefixes: string[] = []): boolean {
  const prefixes = ['wordpress_logged_in_', 'wp-postpass_', ...additionalPrefixes];
  return header.split(';').some((cookie) => prefixes.some((prefix) => cookie.trim().startsWith(prefix)));
}

export function isLoggedInCookie(header: string): boolean {
  return /(?:^|;\s*)wordpress_logged_in_/.test(header);
}

export function readCookie(header: string, name: string): string | undefined {
  for (const cookie of header.split(';')) {
    const [cookieName, ...value] = cookie.trim().split('=');

    if (cookieName !== name) continue;

    try {
      return decodeURIComponent(value.join('='));
    } catch {
      return value.join('=');
    }
  }

  return undefined;
}

export function cartTokenCookie(token: string, secure: boolean): string {
  return [
    `${wooCartTokenCookie}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    secure ? 'Secure' : '',
  ].filter(Boolean).join('; ');
}
