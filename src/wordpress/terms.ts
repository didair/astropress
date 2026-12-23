import { readRest, WordPressRestError } from './http/rest.js';

const perPage = 100;

/**
 * Reads the ACF fields of all terms in a taxonomy, by term ID. The field group must have
 * "Show in REST API" turned on.
 *
 * @param restBase The taxonomy's name in the REST API, such as `categories` or `product_tag`.
 */
export async function getTermFields<Fields extends Record<string, unknown> = Record<string, unknown>>(
  restBase: string,
): Promise<Map<number, Fields>> {
  const first = await readPage<Fields>(restBase, 1);
  const rest = await Promise.all(
    Array.from({ length: first.totalPages - 1 }, (_, index) => readPage<Fields>(restBase, index + 2)),
  );

  return new Map([first, ...rest].flatMap(({ terms }) => terms).map(({ id, acf }) => [
    id,
    // PHP can not tell an empty object from an empty list.
    (Array.isArray(acf) || !acf ? {} : acf) as Fields,
  ]));
}

async function readPage<Fields>(restBase: string, page: number) {
  const path = `/wp/v2/${restBase}`;
  const { status, headers, body } = await readRest<Array<{ id: number; acf?: Fields | [] }>>(path, {
    per_page: perPage,
    page,
    _fields: 'id,acf',
  });

  if (status >= 400) throw new WordPressRestError(path, status);

  return { terms: body, totalPages: Number(headers['x-wp-totalpages'] ?? 1) };
}
