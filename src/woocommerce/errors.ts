/** WooCommerce refused a change to the cart, for example because a product is sold out. */
export class WooCommerceCartError extends Error {
  readonly status: number;
  /** WooCommerce's own error code, such as `woocommerce_rest_product_out_of_stock`. */
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'WooCommerceCartError';
    this.status = status;
    this.code = code;
  }
}
