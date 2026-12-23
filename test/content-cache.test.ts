import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ContentCache } from '../src/wordpress/cache/content-cache.js';

function createCache(maxBytes = 1_000_000) {
  const state = { now: 0, version: 'a', loads: 0 };
  const cache = new ContentCache({
    ttl: 10,
    staleFor: 100,
    maxBytes,
    readVersion: () => state.version,
    now: () => state.now,
  });
  const remember = (key = 'key', canShare = true) => cache.remember(
    key,
    async () => ({ load: (state.loads += 1) }),
    { canShare: () => canShare },
  );

  return { cache, state, remember };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('loads once for everyone who asks at the same time', async () => {
  const { state, remember } = createCache();

  assert.deepEqual(await Promise.all([remember(), remember(), remember()]), [{ load: 1 }, { load: 1 }, { load: 1 }]);
  assert.deepEqual(await remember(), { load: 1 });
  assert.equal(state.loads, 1);
});

test('values that may not be shared are loaded for each visitor', async () => {
  const { remember } = createCache();
  const results = await Promise.all([remember('key', false), remember('key', false)]);

  assert.notDeepEqual(results[0], results[1]);
  assert.deepEqual(await remember('key', false), { load: 3 });
});

test('serves an old value while loading a new one, but not forever', async () => {
  const { state, remember } = createCache();
  await remember();

  state.now = 11_000;
  assert.deepEqual(await remember(), { load: 1 });
  await settle();
  assert.deepEqual(await remember(), { load: 2 });

  state.now = 500_000;
  assert.deepEqual(await remember(), { load: 3 });
});

test('a failed refresh keeps the old value', async (t) => {
  const { cache, state, remember } = createCache();
  t.mock.method(console, 'error', () => undefined);
  await remember();

  state.now = 11_000;
  const failing = () => cache.remember('key', () => Promise.reject(new Error('offline')), { canShare: () => true });
  assert.deepEqual(await failing(), { load: 1 });
  await settle();
  assert.deepEqual(await failing(), { load: 1 });
});

test('drops everything when content changes', async () => {
  const { state, remember } = createCache();
  await remember();

  state.version = 'b';
  assert.deepEqual(await remember(), { load: 2 });
});

test('does not keep a value when content changed while it was loading', async () => {
  const { cache, state, remember } = createCache();
  const loading = remember();
  state.version = 'b';
  await loading;
  await settle();

  assert.equal(cache.get('key'), undefined);
});

test('callers can not change what others receive', async () => {
  const { remember } = createCache();
  await remember();
  (await remember()).load = 99;

  assert.deepEqual(await remember(), { load: 1 });
});

test('removes the least recently used values when it is full', async () => {
  const { cache, remember } = createCache(60);
  await remember('a');
  await remember('b');
  await remember('a');
  await remember('c');
  await settle();

  assert.equal(cache.get('b'), undefined);
  assert.ok(cache.get('a') && cache.get('c'));
});
