import type { WpContentItem } from './content.js';

export interface WpArchivePayload {
  items: WpContentItem[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export type WpResolvedRoute =
  | {
      kind: 'page';
      postType: 'page';
      restBase: 'pages';
      slug: string;
      item: WpContentItem<'page'>;
      isFrontPage?: boolean;
    }
  | {
      kind: 'single';
      postType: string;
      restBase: string;
      slug: string;
      item: WpContentItem;
    }
  | {
      kind: 'postsArchive' | 'postTypeArchive';
      postType: string;
      restBase: string;
      slug: string;
      title: string;
      items: WpContentItem[];
      page: number;
      perPage: number;
      total: number;
      totalPages: number;
    }
  | {
      kind: 'search';
      postType: string;
      restBase: string;
      slug: string;
      title: string;
      items: WpContentItem[];
      page: number;
      perPage: number;
      total: number;
      totalPages: number;
      search: string;
    }
  | {
      kind: 'taxonomyArchive';
      postType: string;
      restBase: string;
      slug: string;
      title: string;
      items: WpContentItem[];
      page: number;
      perPage: number;
      total: number;
      totalPages: number;
      taxonomy: string;
      taxonomyRestBase: string;
      termId: number;
      termName: string;
    };
