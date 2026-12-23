import { defineLiveCollection } from 'astro/content/config';
import { wpMenuLoader, wpPostTypeLoader, wpRouteLoader } from './wordpress/loaders.js';
import { wpContentItemSchema, wpMenuSchema, wpResolvedRouteSchema } from './wordpress/schemas.js';

/** A live collection with the published items of a post type. */
export function postTypeCollection(postType: string) {
  return defineLiveCollection({ loader: wpPostTypeLoader({ postType }), schema: wpContentItemSchema });
}

type PostTypeCollections<Names extends string> = Record<Names, ReturnType<typeof postTypeCollection>>;

/**
 * The live collections every site has: `routes`, `posts`, `pages` and `menus`.
 *
 * Custom post types are added by name: `wordPressCollections({ products: 'product' })`.
 */
export function wordPressCollections<Names extends string = never>(postTypes?: Record<Names, string>) {
  const custom = Object.fromEntries(
    Object.entries<string>(postTypes ?? {}).map(([name, postType]) => [name, postTypeCollection(postType)]),
  ) as PostTypeCollections<Names>;

  return {
    routes: defineLiveCollection({ loader: wpRouteLoader(), schema: wpResolvedRouteSchema }),
    posts: postTypeCollection('post'),
    pages: postTypeCollection('page'),
    menus: defineLiveCollection({ loader: wpMenuLoader(), schema: wpMenuSchema }),
    ...custom,
  };
}
