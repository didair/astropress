import { defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import {
  getCurrentCustomer,
  getCurrentCustomerReviews,
  getCustomerOrders,
  updateCurrentCustomer,
} from '../woocommerce/account.js';
import type { WooCustomerReview, WooCustomerReviewQuery, WooOrder, WooOrderQuery } from '../woocommerce/types.js';
import { reportingErrors } from './errors.js';
import type { Action } from './types.js';

const address = z.object({
  firstName: z.string(),
  lastName: z.string(),
  company: z.string(),
  address1: z.string(),
  address2: z.string(),
  city: z.string(),
  postcode: z.string(),
  country: z.string(),
  state: z.string(),
  email: z.string(),
  phone: z.string(),
}).partial();

const paging = {
  page: z.number().int().min(1).optional(),
  perPage: z.number().int().min(1).max(100).optional(),
};

const getOrders: Action<WooOrderQuery | undefined, WooOrder[]> = defineAction({
  input: z.object({
    ...paging,
    status: z.union([z.string(), z.array(z.string())]).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    orderby: z.string().optional(),
  }).optional(),
  handler: (input, context) => reportingErrors(() => getCustomerOrders(input, context)),
});

const getReviews: Action<WooCustomerReviewQuery | undefined, WooCustomerReview[]> = defineAction({
  input: z.object({
    ...paging,
    productId: z.number().int().optional(),
    status: z.string().optional(),
  }).optional(),
  handler: (input, context) => reportingErrors(() => getCurrentCustomerReviews(input, context)),
});

/** Actions for the signed-in WooCommerce customer. */
export const account = {
  /** Null for visitors who are not signed in. */
  getCustomer: defineAction({
    handler: (_, context) => reportingErrors(() => getCurrentCustomer(context)),
  }),

  updateCustomer: defineAction({
    input: z.object({
      email: z.string().optional(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      displayName: z.string().optional(),
      billing: address.optional(),
      shipping: address.optional(),
    }),
    handler: (input, context) => reportingErrors(() => updateCurrentCustomer(input, context)),
  }),

  getOrders,
  getReviews,
};
