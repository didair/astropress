import { getAuthContext } from '../wordpress/auth.js';
import {
  forwardResponseCookies,
  getRequestContext,
  type AstroPressAstroLike,
  type AstroPressRequestContext,
} from '../wordpress/context.js';
import { cartTokenCookie, hasPersonalCookies, isLoggedInCookie } from '../wordpress/http/cookies.js';
import { getWordPressRequestBaseUrl } from '../wordpress/http/endpoint.js';
import { readRestBody } from '../wordpress/http/rest.js';
import { storeApiPath } from './store-api.js';
import type {
  WooAddCartItemOptions,
  WooCart,
  WooRemoveCartItemOptions,
  WooUpdateCartItemOptions,
} from './types.js';

/**
 * The cart belongs to one visitor. Its requests carry cookies and tokens, so they are never
 * batched or cached. Visitors who have no cart yet all get the same empty one.
 */
export async function getCart(input?: AstroPressAstroLike): Promise<WooCart> {
  const context = getRequestContext(input);

  return hasPersonalCookies(context.cookie) || context.wooCartToken
    ? fetchCart(context)
    : readRestBody<WooCart>(`${storeApiPath}/cart`);
}

export function addCartItem(options: WooAddCartItemOptions, input?: AstroPressAstroLike): Promise<WooCart> {
  // JSON.stringify leaves out the values that are undefined.
  return changeCart('cart/add-item', {
    id: options.id,
    quantity: options.quantity,
    variation: options.variation,
    item_data: options.item_data ?? options.itemData,
  }, input);
}

export const addToCart = addCartItem;

export function updateCartItem(options: WooUpdateCartItemOptions, input?: AstroPressAstroLike): Promise<WooCart> {
  return changeCart('cart/update-item', { ...options }, input);
}

export function removeCartItem(options: WooRemoveCartItemOptions, input?: AstroPressAstroLike): Promise<WooCart> {
  return changeCart('cart/remove-item', { ...options }, input);
}

async function changeCart(path: string, body: Record<string, unknown>, input?: AstroPressAstroLike): Promise<WooCart> {
  const context = getRequestContext(input);

  // A guest's first change needs a cart to change. Fetching it gives the visitor a token.
  if (!context.wooCartToken && !isLoggedInCookie(context.cookie)) {
    await fetchCart(context);
  }

  const response = await fetch(cartUrl(path), {
    method: 'POST',
    headers: { ...await cartHeaders(context), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (response.ok) forwardResponseCookies(response, context);
  return readCart(response, context);
}

async function fetchCart(context: AstroPressRequestContext): Promise<WooCart> {
  return readCart(await fetch(cartUrl('cart'), { headers: await cartHeaders(context) }), context);
}

async function readCart(response: Response, context: AstroPressRequestContext): Promise<WooCart> {
  if (!response.ok) {
    const message = `WooCommerce cart request failed: ${response.status} ${response.statusText}`;
    throw new Error(`${message} ${await response.text()}`.trim());
  }

  rememberCartToken(response.headers.get('cart-token'), context);
  return response.json() as Promise<WooCart>;
}

/** Guests are identified by their cart token, and customers by their login and a nonce. */
async function cartHeaders(context: AstroPressRequestContext): Promise<Record<string, string>> {
  const headers: Record<string, string> = context.cookie ? { cookie: context.cookie } : {};
  const woocommerce = isLoggedInCookie(context.cookie) ? (await getAuthContext()).woocommerce : undefined;

  if (context.wooCartToken && !woocommerce?.customer) {
    headers['cart-token'] = context.wooCartToken;
  } else if (woocommerce?.storeApiNonce) {
    headers.nonce = woocommerce.storeApiNonce;
    headers['x-wp-nonce'] = woocommerce.storeApiNonce;
  }

  return headers;
}

function rememberCartToken(token: string | null, context: AstroPressRequestContext): void {
  if (!token) return;

  const cookie = cartTokenCookie(token, context.url.protocol === 'https:');
  context.wooCartToken = token;
  context.responseHeaders.append('set-cookie', cookie);
  context.responseCookies.push(cookie);
}

function cartUrl(path: string): string {
  return `${getWordPressRequestBaseUrl()}/wp-json${storeApiPath}/${path}`;
}
