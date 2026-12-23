import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** WordPress writes a new value here when content changes. The Astro process reads it. */
export function contentVersionFile(root: string): string {
  return join(root, '.astropress/content-version');
}

export function createContentVersionFile(root: string): void {
  const file = contentVersionFile(root);

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, String(Date.now()));
  // PHP-FPM may run as another user than the one starting AstroPress.
  chmodSync(file, 0o666);
}
