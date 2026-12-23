import { WordPressRestError } from '../wordpress/http/rest.js';
import { readStore } from './store-api.js';
import type {
  QueryValue,
  WooAttribute,
  WooCollection,
  WooPriceRange,
  WooProduct,
  WooProductTerm,
  WooQuery,
  WooReview,
  WooReviewQuery,
} from './types.js';

export async function getProducts(query: WooQuery = {}): Promise<WooProduct[]> {
  const { items } = await getProductCollection(query);
  return items;
}

export async function getProductCollection(query: WooQuery = {}): Promise<WooCollection<WooProduct>> {
  const { body: items, headers } = await readStore<WooProduct[]>('products', query);

  return {
    items,
    page: Number(query.page ?? 1),
    perPage: Number(query.perPage ?? query.per_page ?? items.length),
    total: Number(headers['x-wp-total'] ?? items.length),
    totalPages: Number(headers['x-wp-totalpages'] ?? 1),
  };
}

/** The lowest and highest price of the products a query matches, or null when there are none. */
export async function getProductPriceRange(query: WooQuery = {}): Promise<WooPriceRange | null> {
  const { price_range: range } = await read<{ price_range: { min_price: string; max_price: string } | null }>(
    'products/collection-data',
    { ...query, calculate_price_range: true },
  );

  return range && { min: Number(range.min_price), max: Number(range.max_price) };
}

export function getProduct(id: number): Promise<WooProduct> {
  return read<WooProduct>(`products/${id}`);
}

export async function getProductBySlug(slug: string): Promise<WooProduct | null> {
  const [product] = await getProducts({ slug, perPage: 1 });
  return product ?? null;
}

export function getProductCategories(query: WooQuery = {}): Promise<WooProductTerm[]> {
  return read('products/categories', query);
}

export function getProductTags(query: WooQuery = {}): Promise<WooProductTerm[]> {
  return read('products/tags', query);
}

/** Brands are missing from older WooCommerce versions, which counts as having none. */
export async function getProductBrands(query: WooQuery = {}): Promise<WooProductTerm[]> {
  try {
    return await read<WooProductTerm[]>('products/brands', query);
  } catch (error) {
    if (error instanceof WordPressRestError && error.status === 404) return [];
    throw error;
  }
}

export function getProductAttributes(query: WooQuery = {}): Promise<WooAttribute[]> {
  return read('products/attributes', query);
}

export function getProductAttributeTerms(attributeId: number, query: WooQuery = {}): Promise<WooProductTerm[]> {
  return read(`products/attributes/${attributeId}/terms`, query);
}

export function getProductReviews({ productId, ...query }: WooReviewQuery = {}): Promise<WooReview[]> {
  return read('products/reviews', productId === undefined ? query : { ...query, product_id: productId });
}

async function read<T>(path: string, query: Record<string, QueryValue> = {}): Promise<T> {
  const { body } = await readStore<T>(path, query);
  return body;
}
