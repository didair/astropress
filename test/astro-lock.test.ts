import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import net, { type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { removeStalePreviewLock } from '../src/runtime/astro-lock.js';

test('a preview lock is only removed when its server is gone', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'astropress-'));
  const lockFile = join(root, '.astro/preview.json');
  const server = net.createServer().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => rmSync(root, { recursive: true }));

  await removeStalePreviewLock(root);

  mkdirSync(join(root, '.astro'));
  const { port } = server.address() as AddressInfo;
  // The process ID is alive in both cases, as it can be after a container restart.
  writeFileSync(lockFile, JSON.stringify({ pid: process.pid, url: `http://127.0.0.1:${port}` }));

  await removeStalePreviewLock(root);
  assert.equal(existsSync(lockFile), true);

  await new Promise((resolve) => server.close(resolve));
  await removeStalePreviewLock(root);
  assert.equal(existsSync(lockFile), false);
});
