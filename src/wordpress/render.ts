import { getRequestContext } from './context.js';
import { capturedAction, fetchHooks } from './hooks.js';
import { loadDocumentAt } from './page/load-page.js';
import type { TemplateContext } from './templates.js';

export interface RenderWordPressPageOptions {
  /** Renders this post instead of the current page. */
  postId?: number;
  context?: TemplateContext;
  /** Actions to return in `fragments`. Defaults to `wp_head`, `wp_body_open` and `wp_footer`. */
  include?: string[];
  /** Set to false for pages that differ per visitor, such as checkout. */
  cache?: boolean;
  /** @deprecated The content always goes through `the_content`. Use `hooks.filter()` for others. */
  contentFilter?: string;
  /** @deprecated The cart token is read from the request. */
  cartToken?: string;
}

export interface RenderedWordPressPage {
  ok: true;
  postId: number;
  postType: string;
  content: string;
  include: string[];
  fragments: Record<string, string>;
}

/** Returns a post's content together with the output plugins add around it. */
export async function renderWordPressPage(
  input: TemplateContext | RenderWordPressPageOptions = {},
): Promise<RenderedWordPressPage> {
  const options: RenderWordPressPageOptions = isTemplateContext(input) ? { context: input } : input;
  const request = getRequestContext();
  const { context } = options;
  const contextItem = context && 'item' in context ? context.item : undefined;
  const isOtherPost = options.postId !== undefined && options.postId !== contextItem?.id;
  const path = isOtherPost ? `/?p=${options.postId}` : context?.path || `${request.url.pathname}${request.url.search}`;
  const document = await loadDocumentAt(path, request);

  if (!document?.route || !('item' in document.route)) {
    throw new Error(`WordPress page rendering failed: ${path} is not a single page or post.`);
  }

  if (options.cache === false) {
    request.responseHeaders.set('cache-control', 'private, no-store, max-age=0');
  }

  const { item } = document.route;
  const include = options.include ?? ['wp_head', 'wp_body_open', 'wp_footer'];
  const fragments: Record<string, string> = {};
  const missing: string[] = [];

  for (const hook of include) {
    const captured = capturedAction(document, hook);
    if (captured === undefined) missing.push(hook);
    else fragments[hook] = captured;
  }

  if (missing.length > 0) {
    const outputs = await fetchHooks(request, path, missing.map((hook) => ({ type: 'action', hook, args: [] })));
    missing.forEach((hook, index) => { fragments[hook] = outputs[index]?.rendered ?? ''; });
  }

  return { ok: true, postId: item.id, postType: item.type, content: item.content.rendered, include, fragments };
}

function isTemplateContext(input: TemplateContext | RenderWordPressPageOptions): input is TemplateContext {
  return 'kind' in input && 'route' in input;
}
