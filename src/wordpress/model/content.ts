export interface WpRenderedField {
  rendered: string;
}

export type WpAdditionalData = Record<string, unknown>;

export interface WpTerm<Taxonomy extends string = string> {
  id: number;
  termId: number;
  taxonomy: Taxonomy;
  slug: string;
  name: string;
  description: string;
  link: string;
  parent: number;
  count: number;
}

export interface WpMediaSize {
  file: string;
  width: number;
  height: number;
  mimeType: string;
  url: string;
}

export interface WpMediaItem {
  id: number;
  url: string;
  alt: string;
  caption: string;
  title: string;
  description: string;
  mimeType: string;
  mediaType: 'image' | 'file' | string;
  width: number | null;
  height: number | null;
  sizes: Record<string, WpMediaSize>;
}

export type WpContentItem<
  PostType extends string = string,
  AdditionalData extends WpAdditionalData = WpAdditionalData,
> = {
  id: number;
  slug: string;
  type: PostType;
  link: string;
  title: WpRenderedField;
  content: WpRenderedField;
  excerpt?: WpRenderedField;
  date?: string;
  modified?: string;
  acf: Record<string, unknown>;
  taxonomies: Record<string, number[]>;
  terms: Record<string, WpTerm[]>;
  featuredMediaId: number;
  featuredMedia: WpMediaItem | null;
} & AdditionalData;
