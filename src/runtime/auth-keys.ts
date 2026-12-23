import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const keyNames = [
  'AUTH_KEY',
  'SECURE_AUTH_KEY',
  'LOGGED_IN_KEY',
  'NONCE_KEY',
  'AUTH_SALT',
  'SECURE_AUTH_SALT',
  'LOGGED_IN_SALT',
  'NONCE_SALT',
];

/**
 * The keys WordPress signs logins with. Changing them signs everyone out, so keys that are
 * missing from the environment are generated once and kept in `.astropress/auth-keys.json`.
 */
export function loadAuthKeys(root: string): Record<string, string> {
  const file = join(root, '.astropress/auth-keys.json');
  const stored = readStoredKeys(file);
  const generated: string[] = [];

  const keys = Object.fromEntries(keyNames.map((name) => {
    const known = process.env[name] || stored[name];
    if (!known) generated.push(name);
    return [name, known || randomBytes(48).toString('base64')];
  }));

  if (generated.length > 0) {
    const added = Object.fromEntries(generated.map((name) => [name, keys[name]!]));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ ...stored, ...added }, null, 2)}\n`, { mode: 0o600 });

    if (process.env.NODE_ENV === 'production') {
      console.warn(`! Generated ${generated.join(', ')}. Set them as environment variables, or everyone is signed out when .astropress/ is replaced.`);
    }
  }

  return keys;
}

function readStoredKeys(file: string): Record<string, string> {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, string> : {};
}
