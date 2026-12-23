import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageContentDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../defaults/wordpress/content');

/** Files AstroPress owns inside the project's content directory. Replaced on every start. */
const managedPaths = ['mu-plugins/astropress-bridge.php', 'mu-plugins/astropress-bridge', 'themes/astropress'];

/** Left behind by versions from before the project was renamed. */
const legacyPaths = ['mu-plugins/vitewp-bridge.php', 'mu-plugins/vitewp-bridge', 'themes/vitewp'];

export function prepareContentDirectory(docroot: string, contentDir: string): void {
  for (const directory of ['plugins', 'mu-plugins', 'uploads']) {
    mkdirSync(join(contentDir, directory), { recursive: true });
  }

  for (const path of legacyPaths) {
    rmSync(join(contentDir, path), { recursive: true, force: true });
  }

  for (const path of managedPaths) {
    replaceWithPackageCopy(path, contentDir);
  }

  linkContentDirectory(docroot, contentDir);
}

/** Removes the old copy first, so files dropped in a new version do not stay behind. */
function replaceWithPackageCopy(path: string, contentDir: string): void {
  const source = join(packageContentDir, path);
  const destination = join(contentDir, path);

  if (!existsSync(source)) return;

  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, { recursive: true });
}

function linkContentDirectory(docroot: string, contentDir: string): void {
  const link = join(docroot, 'wp-content');

  if (!existsSync(link)) {
    symlinkSync(relative(docroot, contentDir), link, 'dir');
  }
}
