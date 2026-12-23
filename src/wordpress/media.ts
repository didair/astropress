import type { WpMediaItem } from './model/content.js';

export interface WpImageAttributes {
  src: string;
  srcset?: string;
  width?: number;
  height?: number;
  alt: string;
}

/** Attributes for an `<img>` that lets the browser choose between all sizes WordPress made. */
export function getImageAttributes(media: WpMediaItem, size = 'large'): WpImageAttributes {
  const srcset = Object.values(media.sizes ?? {})
    .filter(({ url, width }) => url && width)
    .sort((a, b) => a.width - b.width)
    .map(({ url, width }) => `${url} ${width}w`)
    .join(', ');

  return {
    src: media.sizes?.[size]?.url || media.url,
    srcset: srcset || undefined,
    width: media.width ?? undefined,
    height: media.height ?? undefined,
    alt: media.alt || '',
  };
}
