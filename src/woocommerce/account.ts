import { AstroPressAuthRequiredError } from '../wordpress/auth-errors.js';
import { getAuthContext, postInternalAction } from '../wordpress/auth.js';
import { getRequestContext, type AstroPressAstroLike } from '../wordpress/context.js';
import { isLoggedInCookie } from '../wordpress/http/cookies.js';
import type {
  WooCustomer,
  WooCustomerReview,
  WooCustomerReviewInput,
  WooCustomerReviewQuery,
  WooOrder,
  WooOrderLookup,
  WooOrderQuery,
  WooUpdateCustomerInput,
} from './types.js';

/** Visitors without a login cookie are answered without asking WordPress. */
export async function getCurrentCustomer(input?: AstroPressAstroLike): Promise<WooCustomer | null> {
  if (!isLoggedInCookie(getRequestContext(input).cookie)) return null;
  return postAccountAction('customer', {}, input);
}

export function updateCurrentCustomer(update: WooUpdateCustomerInput, input?: AstroPressAstroLike): Promise<WooCustomer> {
  return postAccountAction('update_customer', { ...update }, input);
}

export async function requireCustomer(input?: AstroPressAstroLike): Promise<WooCustomer> {
  const customer = await getCurrentCustomer(input);

  if (!customer) {
    const auth = await getAuthContext(input);
    throw new AstroPressAuthRequiredError(auth.woocommerce?.myAccountUrl ?? auth.loginUrl);
  }

  return customer;
}

export function getCustomerOrders(query: WooOrderQuery = {}, input?: AstroPressAstroLike): Promise<WooOrder[]> {
  return postAccountAction('orders', { ...query }, input);
}

/**
 * Finds an order by its key, for pages that guests reach from a link or after paying.
 * Null when there is no such order or the key is wrong.
 */
export async function getOrderByKey(lookup: WooOrderLookup, input?: AstroPressAstroLike): Promise<WooOrder | null> {
  if (!Number.isInteger(lookup.id) || lookup.id <= 0 || !lookup.key) return null;

  const { order } = await postAccountAction<{ order: WooOrder | null }>('order', { ...lookup }, input);
  return order;
}

export function getCurrentCustomerReviews(
  query: WooCustomerReviewQuery = {},
  input?: AstroPressAstroLike,
): Promise<WooCustomerReview[]> {
  return postAccountAction('reviews', { ...query }, input);
}

export function createOrUpdateCurrentCustomerReview(
  review: WooCustomerReviewInput,
  input?: AstroPressAstroLike,
): Promise<WooCustomerReview> {
  return postAccountAction('upsert_review', { ...review }, input);
}

export const upsertCurrentCustomerReview = createOrUpdateCurrentCustomerReview;

async function postAccountAction<T>(
  action: string,
  body: Record<string, unknown>,
  input?: AstroPressAstroLike,
): Promise<T> {
  return postInternalAction<T>(getRequestContext(input), 'astropress_internal_woocommerce', { action, ...body });
}
