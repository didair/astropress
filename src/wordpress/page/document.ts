import type { WpAuthContext } from '../model/auth.js';
import type { WpResolvedRoute } from '../model/routes.js';
import type { PreloadedRestResponse } from '../http/rest.js';

/** The parts of a page WordPress and its plugins produce around the content. */
export interface WordPressPage {
  /** Output of `wp_head`. */
  head: string;
  /** Output of `wp_body_open`. */
  bodyOpen: string;
  /** Output of `wp_footer`. */
  footer: string;
  /** Classes from `body_class`. */
  bodyClass: string;
  /** Site language, for example `sv-SE`. */
  language: string;
  /** Output of the actions listed in `wordpress.hooks.capture`. */
  hooks: Record<string, string>;
  /** Values added with the `astropress/page_data` PHP filter. */
  data: Record<string, unknown>;
}

export interface VisitorCart {
  body: unknown;
  /** Identifies the cart in later requests. */
  token: string;
}

/** One WordPress request's answer for a URL. Produced by `PageDocument.php`. */
export interface WordPressDocument extends WordPressPage {
  status: number;
  /** Null when WordPress has nothing at this URL. */
  route: WpResolvedRoute | null;
  preload: PreloadedRestResponse[];
  auth: WpAuthContext;
  /** The visitor's WooCommerce cart as the Store API returns it. Null when they have none. */
  cart?: VisitorCart | null;
}

export function toWordPressPage(document: WordPressDocument): WordPressPage {
  const { head, bodyOpen, footer, bodyClass, language, hooks, data } = document;
  return { head, bodyOpen, footer, bodyClass, language, hooks, data };
}
