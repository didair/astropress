import { ActionError } from 'astro:actions';
import { WooCommerceCartError } from '../woocommerce/errors.js';
import { AstroPressAuthActionError } from '../wordpress/auth-errors.js';

/** Runs an action, and tells the browser why WordPress or WooCommerce refused it. */
export async function reportingErrors<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AstroPressAuthActionError || error instanceof WooCommerceCartError) {
      throw new ActionError({ code: ActionError.statusToCode(error.status), message: error.message });
    }

    throw error;
  }
}
