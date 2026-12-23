import type { CacheHint, LiveDataCollection, LiveDataEntry } from 'astro';
import type { LiveLoader as AstroLiveLoader } from 'astro/loaders';
import { readRest, readRestBody, WordPressRestError } from './http/rest.js';
import { getMenus, type WpMenu } from './menus.js';
import type { WpContentItem } from './model/content.js';
import type { WpArchivePayload, WpResolvedRoute } from './model/routes.js';
import { resolveWordPressRoute } from './page/load-page.js';

export type LiveCacheHint = CacheHint;
export type LiveEntry<TData extends Record<string, any>> = LiveDataEntry<TData>;
export type LiveCollection<TData extends Record<string, any>> = LiveDataCollection<TData>;
export type LiveLoader<
  TData extends Record<string, any>,
  TEntryFilter extends Record<string, any> | never,
  TCollectionFilter extends Record<string, any> | never,
> = AstroLiveLoader<TData, TEntryFilter, TCollectionFilter>;

export interface WpRouteEntryFilter {
  path?: string;
  id?: string;
}

export interface WpRouteCollectionFilter {
  paths?: string[];
}

export function wpRouteLoader(): LiveLoader<WpResolvedRouteData, WpRouteEntryFilter, WpRouteCollectionFilter> {
  return {
    name: 'astropress:routes',
    async loadEntry({ filter }) {
      const path = filter.path ?? filter.id ?? '/';
      const route = await resolveWordPressRoute(path);

      if (!route) {
        return undefined;
      }

      return {
        id: normalizeRouteId(path),
        data: route as WpResolvedRouteData,
        cacheHint: routeCacheHint(path, route),
      };
    },
    async loadCollection({ filter }) {
      const paths = filter?.paths ?? ['/'];
      const entries: Array<LiveEntry<WpResolvedRouteData>> = [];

      for (const path of paths) {
        const route = await resolveWordPressRoute(path);
        if (route) {
          entries.push({
            id: normalizeRouteId(path),
            data: route as WpResolvedRouteData,
            cacheHint: routeCacheHint(path, route),
          });
        }
      }

      return {
        entries,
        cacheHint: mergeCacheHints(entries.map((entry) => entry.cacheHint)),
      };
    },
  };
}

export interface WpPostTypeLoaderOptions {
  postType: string;
  /** @deprecated No longer needed. Items are read by post type. */
  restBase?: string;
}

export interface WpPostEntryFilter {
  id?: string | number;
  slug?: string;
}

export interface WpPostCollectionFilter {
  page?: number;
  perPage?: number;
  search?: string;
  slug?: string;
}

export function wpPostTypeLoader(options: WpPostTypeLoaderOptions): LiveLoader<WpContentItemData, WpPostEntryFilter, WpPostCollectionFilter> {
  const { postType } = options;

  return {
    name: `astropress:${postType}`,
    async loadEntry({ filter }) {
      const item = filter.id !== undefined
        ? await fetchItemById(filter.id)
        : filter.slug
          ? (await fetchItems(postType, { slug: filter.slug, perPage: 1 }))[0]
          : undefined;

      return item ? contentEntry(item) : undefined;
    },
    async loadCollection({ filter }) {
      const entries = (await fetchItems(postType, filter ?? {})).map(contentEntry);

      return {
        entries,
        cacheHint: mergeCacheHints(entries.map((entry) => entry.cacheHint)),
      };
    },
  };
}

export interface WpMenuEntryFilter {
  id?: string | number;
  slug?: string;
  location?: string;
}

export interface WpMenuCollectionFilter {
  location?: string;
}

export function wpMenuLoader(): LiveLoader<WpMenuData, WpMenuEntryFilter, WpMenuCollectionFilter> {
  return {
    name: 'astropress:menus',
    async loadEntry({ filter }) {
      const payload = await getMenus();
      const locationId = filter.location ? payload.locations[filter.location] : undefined;
      const menu = payload.menus.find((candidate) => {
        return candidate.id === Number(filter.id ?? locationId)
          || candidate.slug === filter.slug;
      });

      return menu ? menuEntry(menu) : undefined;
    },
    async loadCollection({ filter }) {
      const payload = await getMenus();
      const locationId = filter?.location ? payload.locations[filter.location] : undefined;
      const menus = locationId
        ? payload.menus.filter((menu) => menu.id === locationId)
        : payload.menus;

      return {
        entries: menus.map(menuEntry),
        cacheHint: { tags: ['wordpress:menus'] },
      };
    },
  };
}

type WpResolvedRouteData = WpResolvedRoute & Record<string, unknown>;
type WpContentItemData = WpContentItem & Record<string, unknown>;
type WpMenuData = WpMenu & Record<string, unknown>;

async function fetchItemById(id: string | number): Promise<WpContentItem | undefined> {
  const response = await readRest<WpContentItem>('/astropress/v1/post', { id });

  if (response.status === 404) return undefined;
  if (response.status >= 400) throw new WordPressRestError('/astropress/v1/post', response.status);

  return response.body;
}

async function fetchItems(postType: string, filter: WpPostCollectionFilter): Promise<WpContentItem[]> {
  const archive = await readRestBody<WpArchivePayload>('/astropress/v1/archive', { postType, ...filter });
  return archive.items;
}

function contentEntry(item: WpContentItem): LiveEntry<WpContentItemData> {
  return {
    id: String(item.id),
    data: item as WpContentItemData,
    cacheHint: {
      tags: [`wordpress:${item.type}`, `wordpress:${item.type}:${item.id}`],
      lastModified: item.modified ? new Date(item.modified) : undefined,
    },
  };
}

function menuEntry(menu: WpMenu): LiveEntry<WpMenuData> {
  return {
    id: String(menu.id),
    data: menu as WpMenuData,
    cacheHint: {
      tags: ['wordpress:menus', `wordpress:menu:${menu.slug}`],
    },
  };
}

function routeCacheHint(path: string, route: WpResolvedRoute): LiveCacheHint {
  if (route.kind === 'page' || route.kind === 'single') {
    return {
      tags: [`wordpress:route:${normalizeRouteId(path)}`, `wordpress:${route.postType}:${route.item.id}`],
      lastModified: route.item.modified ? new Date(route.item.modified) : undefined,
    };
  }

  return {
    tags: [`wordpress:route:${normalizeRouteId(path)}`, `wordpress:${route.kind}`],
  };
}

function mergeCacheHints(hints: Array<LiveCacheHint | undefined>): LiveCacheHint | undefined {
  const tags = new Set<string>();
  let lastModified: Date | undefined;

  for (const hint of hints) {
    hint?.tags?.forEach((tag) => tags.add(tag));

    if (hint?.lastModified && (!lastModified || hint.lastModified > lastModified)) {
      lastModified = hint.lastModified;
    }
  }

  if (tags.size === 0 && !lastModified) {
    return undefined;
  }

  return {
    tags: [...tags],
    lastModified,
  };
}

function normalizeRouteId(path: string) {
  return path || '/';
}
