export interface WordPressContentProps {
  /** Content rendered by WordPress, such as `item.content.rendered`. */
  html: string;
}

/** Shows WordPress content, with the blocks that have a `render.astro` rendered by Astro. */
export const WordPressContent: (props: WordPressContentProps) => any;
