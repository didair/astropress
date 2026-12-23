/** A block of the project that is rendered by its `render.astro`. */
export interface AstroBlockPart {
  name: string;
  attributes: Record<string, unknown>;
  /** What the block contains, for the component's `<slot />`. */
  parts: ContentPart[];
}

/** Content is a list of HTML fragments with blocks in between. */
export type ContentPart = string | AstroBlockPart;

/** Added around the blocks by `AstroBlocks.php`. */
const marker = /<!--astropress:block (\S+) ([\w+/=]+)-->|<!--\/astropress:block-->/g;

/** Splits rendered WordPress content at the blocks that Astro renders itself. */
export function parseBlockContent(html: string): ContentPart[] {
  const root: ContentPart[] = [];
  const open: ContentPart[][] = [root];
  let offset = 0;

  for (const match of html.matchAll(marker)) {
    const [text, name, attributes] = match;
    const parts = open.at(-1)!;

    if (match.index > offset) parts.push(html.slice(offset, match.index));
    offset = match.index + text.length;

    if (name && attributes) {
      const block: AstroBlockPart = { name, attributes: decodeAttributes(attributes), parts: [] };
      parts.push(block);
      open.push(block.parts);
    } else if (open.length > 1) {
      open.pop();
    }
  }

  if (offset < html.length) open.at(-1)!.push(html.slice(offset));
  return root;
}

function decodeAttributes(encoded: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) as Record<string, unknown>;
}
