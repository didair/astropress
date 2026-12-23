import { defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { addCartItem, clearCart, getCart, removeCartItem, updateCartItem } from '../woocommerce/cart.js';
import type { WooCart } from '../woocommerce/types.js';
import { reportingErrors } from './errors.js';
import type { Action } from './types.js';

/** Takes the item's key. */
const removeItem: Action<string, WooCart> = defineAction({
  input: z.string(),
  handler: (key, context) => reportingErrors(() => removeCartItem({ key }, context)),
});

/** Actions for the visitor's WooCommerce cart. Each one returns the cart as it is afterwards. */
export const cart = {
  get: defineAction({
    handler: (_, context) => reportingErrors(() => getCart(context)),
  }),

  addCartItem: defineAction({
    input: z.object({
      id: z.number().int(),
      quantity: z.number().int().min(1).optional(),
      variation: z.array(z.object({ attribute: z.string(), value: z.string() })).optional(),
    }),
    handler: (input, context) => reportingErrors(() => addCartItem(input, context)),
  }),

  updateCartItem: defineAction({
    input: z.object({
      key: z.string(),
      quantity: z.number().int().min(1),
    }),
    handler: (input, context) => reportingErrors(() => updateCartItem(input, context)),
  }),

  removeCartItem: removeItem,

  clear: defineAction({
    handler: (_, context) => reportingErrors(() => clearCart(context)),
  }),
};
