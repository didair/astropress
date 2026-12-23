import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadAuthKeys } from '../src/runtime/auth-keys.js';

test('generated keys survive a restart and the environment wins', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'astropress-'));
  t.after(() => {
    delete process.env.NONCE_KEY;
    rmSync(root, { recursive: true });
  });

  const first = loadAuthKeys(root);
  assert.equal(Object.keys(first).length, 8);
  assert.deepEqual(loadAuthKeys(root), first);
  assert.equal(statSync(join(root, '.astropress/auth-keys.json')).mode & 0o777, 0o600);

  process.env.NONCE_KEY = 'from-environment';
  assert.deepEqual(loadAuthKeys(root), { ...first, NONCE_KEY: 'from-environment' });
});
