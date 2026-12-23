import type { WpWooCommerceCustomer } from '../wordpress/model/auth.js';

export type QueryValue = string | number | boolean | Array<string | number | boolean> | undefined | null;

export interface WooQuery {
  page?: number;
  perPage?: number;
  search?: string;
  slug?: string;
  order?: 'asc' | 'desc';
  orderby?: string;
  category?: string | number | Array<string | number>;
  tag?: string | number | Array<string | number>;
  brand?: string | number | Array<string | number>;
  include?: Array<string | number>;
  exclude?: Array<string | number>;
  [key: string]: QueryValue;
}

export interface WooPriceRange {
  /** In the currency's smallest unit, like all Store API prices. */
  min: number;
  max: number;
}

export interface WooCollection<T> {
  items: T[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export interface WooProductImage {
  id: number;
  src: string;
  thumbnail?: string;
  srcset?: string;
  sizes?: string;
  name?: string;
  alt?: string;
}

export interface WooProductTerm {
  id: number;
  name: string;
  slug: string;
  link?: string;
  permalink?: string;
  parent?: number;
  count?: number;
  description?: string;
  image?: WooProductImage | null;
  review_count?: number;
}

export type WooProductBrand = WooProductTerm;

export interface WooProductAttribute {
  id: number;
  name: string;
  taxonomy?: string;
  has_variations?: boolean;
  terms?: WooProductTerm[];
}

export interface WooProductVariationAttribute {
  name: string;
  value: string;
}

export interface WooProductVariation {
  id: number;
  attributes: WooProductVariationAttribute[];
}

export interface WooProductPrices {
  currency_code: string;
  currency_symbol: string;
  currency_minor_unit: number;
  currency_decimal_separator: string;
  currency_thousand_separator: string;
  currency_prefix: string;
  currency_suffix: string;
  price: string;
  regular_price: string;
  sale_price: string;
  price_range?: {
    min_amount: string;
    max_amount: string;
  } | null;
}

export interface WooProduct {
  id: number;
  name: string;
  parent: number;
  slug: string;
  permalink: string;
  type: string;
  variation: string;
  description: string;
  short_description: string;
  sku: string;
  on_sale: boolean;
  prices: WooProductPrices;
  price_html: string;
  average_rating: string;
  review_count: number;
  images: WooProductImage[];
  categories: WooProductTerm[];
  tags: WooProductTerm[];
  brands: WooProductTerm[];
  attributes: WooProductAttribute[];
  variations: WooProductVariation[];
  has_options: boolean;
  is_in_stock: boolean;
  is_purchasable: boolean;
  is_on_backorder: boolean;
  low_stock_remaining: number | null;
  sold_individually: boolean;
  add_to_cart?: {
    text: string;
    description: string;
    url: string;
    minimum: number;
    maximum: number;
    multiple_of: number;
  };
  extensions: Record<string, unknown>;
}

export interface WooAttribute {
  id: number;
  name: string;
  taxonomy: string;
  type: string;
  order: string;
  has_archives: boolean;
}

export interface WooReview {
  id: number;
  date_created: string;
  formatted_date_created: string;
  product_id: number;
  product_name: string;
  product_permalink: string;
  reviewer: string;
  review: string;
  rating: number;
  verified: boolean;
  reviewer_avatar_urls: Record<string, string>;
}

export interface WooReviewQuery {
  productId?: number;
  page?: number;
  perPage?: number;
  [key: string]: QueryValue;
}

export type WooCustomer = WpWooCommerceCustomer;

export interface WooCartItemMeta {
  key?: string;
  name?: string;
  value?: string;
  display?: string;
  [key: string]: unknown;
}

export interface WooCartItemQuantityLimits {
  minimum: number;
  maximum: number;
  multiple_of: number;
  editable: boolean;
}

export interface WooCartItem {
  key: string;
  id: number;
  type: string;
  quantity: number;
  quantity_limits?: WooCartItemQuantityLimits;
  name: string;
  short_description?: string;
  description?: string;
  sku?: string;
  low_stock_remaining?: number | null;
  images: WooProductImage[];
  variation: WooCartItemMeta[];
  item_data: WooCartItemMeta[];
  prices: Record<string, unknown>;
  totals: Record<string, unknown>;
  catalog_visibility?: string;
  permalink?: string;
  extensions: Record<string, unknown>;
  [key: string]: unknown;
}

export interface WooCart {
  items: WooCartItem[];
  items_count: number;
  items_weight: number;
  needs_payment: boolean;
  needs_shipping: boolean;
  has_calculated_shipping: boolean;
  itemsCount?: number;
  itemsWeight?: number;
  needsPayment?: boolean;
  needsShipping?: boolean;
  hasCalculatedShipping?: boolean;
  fees: unknown[];
  totals: Record<string, unknown>;
  errors: unknown[];
  payment_requirements: string[];
  shipping_rates: unknown[];
  cross_sells: unknown[];
  paymentRequirements?: string[];
  shippingRates?: unknown[];
  coupons: unknown[];
  crossSells?: unknown[];
  notices: unknown[];
  extensions: Record<string, unknown>;
  [key: string]: unknown;
}

export interface WooAddCartItemOptions {
  id: number;
  quantity?: number;
  variation?: WooCartItemMeta[] | Record<string, string | number | boolean>;
  itemData?: Record<string, unknown>;
  item_data?: Record<string, unknown>;
}

export interface WooUpdateCartItemOptions {
  key: string;
  quantity: number;
}

export interface WooRemoveCartItemOptions {
  key: string;
}

export interface WooCustomerAddress {
  firstName?: string;
  lastName?: string;
  company?: string;
  address1?: string;
  address2?: string;
  city?: string;
  postcode?: string;
  country?: string;
  state?: string;
  email?: string;
  phone?: string;
  [key: string]: unknown;
}

export interface WooUpdateCustomerInput {
  email?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  billing?: WooCustomerAddress;
  shipping?: WooCustomerAddress;
}

export interface WooOrderQuery {
  page?: number;
  perPage?: number;
  status?: string | string[];
  order?: 'asc' | 'desc';
  orderby?: string;
  /** Names of order fields to return in `meta`. */
  meta?: string[];
}

export interface WooOrderLookup {
  id: number;
  /** The key from the order's links, with or without `wc_order_`. */
  key: string;
  /** Names of order fields to return in `meta`. */
  meta?: string[];
}

export interface WooOrderLineItemMeta {
  id: number;
  key: string;
  value: unknown;
}

export interface WooOrderLineItem {
  id: number;
  productId: number;
  variationId: number;
  name: string;
  quantity: number;
  subtotal: string;
  subtotalTax: string;
  total: string;
  totalTax: string;
  sku: string;
  permalink: string;
  image: WooProductImage | null;
  meta: WooOrderLineItemMeta[];
}

export interface WooOrder {
  id: number;
  number: string;
  orderKey: string;
  status: string;
  currency: string;
  dateCreated: string | null;
  dateModified: string | null;
  datePaid: string | null;
  dateCompleted: string | null;
  total: string;
  totalTax: string;
  subtotal: string;
  discountTotal: string;
  shippingTotal: string;
  shippingTax: string;
  paymentMethod: string;
  paymentMethodTitle: string;
  customerNote: string;
  billing: WooCustomerAddress;
  shipping: WooCustomerAddress;
  /** The fields asked for with `meta`. */
  meta: Record<string, unknown>;
  lineItems: WooOrderLineItem[];
}

export interface WooCustomerReviewQuery {
  page?: number;
  perPage?: number;
  productId?: number;
  status?: string;
}

export interface WooCustomerReview {
  id: number;
  productId: number;
  productName: string;
  productPermalink: string;
  reviewer: string;
  review: string;
  rating: number;
  status: string;
  verified: boolean;
  dateCreated: string;
}

export interface WooCustomerReviewInput {
  id?: number;
  productId: number;
  review: string;
  rating: number;
}
