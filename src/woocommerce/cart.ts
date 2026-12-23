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
import { currentDocument } from '../wordpress/page/load-page.js';
import { WooCommerceCartError } from './errors.js';
import { storeApiPath } from './store-api.js';
import type {
  WooAddCartItemOptions,
  WooCart,
  WooRemoveCartItemOptions,
  WooUpdateCartItemOptions,
} from './types.js';

const cacheKey = 'woocommerce:cart';

/**
 * The cart belongs to one visitor. Its requests carry cookies and tokens, so they are never
 * batched or shared between visitors. Visitors who have no cart yet all get the same empty one.
 *
 * All components of a page can call this. The cart is loaded once, and pages that differ per
 * visitor, such as checkout, already bring it along.
 */
export async function getCart(input?: AstroPressAstroLike): Promise<WooCart> {
  const context = getRequestContext(input);
  let cart = context.cache.get(cacheKey) as Promise<WooCart> | undefined;

  if (!cart) {
    cart = loadCart(context);
    context.cache.set(cacheKey, cart);
    // A failed read may be retried.
    cart.catch(() => context.cache.delete(cacheKey));
  }

  return structuredClone(await cart);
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

/** Removes everything from the cart. */
export async function clearCart(input?: AstroPressAstroLike): Promise<WooCart> {
  const context = getRequestContext(input);

  // Without a cart of their own, there is nothing to remove.
  if (!hasPersonalCookies(context.cookie) && !context.wooCartToken) return getCart(input);

  await sendCartChange(context, 'DELETE', 'cart/items');
  return rememberCart(context, await fetchCart(context));
}

async function loadCart(context: AstroPressRequestContext): Promise<WooCart> {
  const cart = currentDocument(context)?.cart;

  if (cart) {
    rememberCartToken(cart.token, context);
    return cart.body as WooCart;
  }

  return hasPersonalCookies(context.cookie) || context.wooCartToken
    ? fetchCart(context)
    : readRestBody<WooCart>(`${storeApiPath}/cart`);
}

async function changeCart(path: string, body: Record<string, unknown>, input?: AstroPressAstroLike): Promise<WooCart> {
  const context = getRequestContext(input);

  // A guest's first change needs a cart to change. Fetching it gives the visitor a token.
  if (!context.wooCartToken && !isLoggedInCookie(context.cookie)) {
    await fetchCart(context);
  }

  const response = await sendCartChange(context, 'POST', path, body);
  return rememberCart(context, await response.json() as WooCart);
}

async function sendCartChange(
  context: AstroPressRequestContext,
  method: 'POST' | 'DELETE',
  path: string,
  body?: Record<string, unknown>,
): Promise<Response> {
  const response = await requestCart(context, path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body && JSON.stringify(body),
  });

  forwardResponseCookies(response, context);
  return response;
}

async function fetchCart(context: AstroPressRequestContext): Promise<WooCart> {
  const response = await requestCart(context, 'cart');
  return response.json() as Promise<WooCart>;
}

async function requestCart(
  context: AstroPressRequestContext,
  path: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<Response> {
  const response = await fetch(`${getWordPressRequestBaseUrl()}/wp-json${storeApiPath}/${path}`, {
    ...init,
    headers: { ...await cartHeaders(context), ...init.headers },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { code?: string; message?: string };
    throw new WooCommerceCartError(
      response.status,
      error.code ?? 'cart_request_failed',
      error.message ?? `WooCommerce cart request failed: ${response.status} ${response.statusText}`,
    );
  }

  rememberCartToken(response.headers.get('cart-token'), context);
  return response;
}

/** Lets components that render after a change see the new cart. */
function rememberCart(context: AstroPressRequestContext, cart: WooCart): WooCart {
  context.cache.set(cacheKey, Promise.resolve(cart));
  return structuredClone(cart);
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
