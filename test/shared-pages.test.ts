import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { getCart, getCurrentCustomer } from '../src/woocommerce/index.js';
import { getCurrentUser } from '../src/wordpress/auth.js';
import { runWithRequestContext } from '../src/wordpress/context.js';
import { createHooks } from '../src/wordpress/hooks.js';
import { readRestBody } from '../src/wordpress/http/rest.js';
import { loadWordPressPage } from '../src/wordpress/page/load-page.js';
import { withoutTracking } from '../src/wordpress/page/read-document.js';

const directory = mkdtempSync(join(tmpdir(), 'astropress-'));
const versionFile = join(directory, 'content-version');
const cart = 'astropress_woocommerce_cart_token=x';
let version = 0;
let requests: Array<{ url: string; headers: IncomingHttpHeaders }> = [];

/** Prints the visitor's cookies into the page, which shows whose page someone received. */
const wordpress = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString()) : undefined;
  const url = request.url ?? '';
  const cookie = request.headers.cookie ?? '';
  requests.push({ url, headers: request.headers });

  if (url.includes('/batch')) {
    response.end(JSON.stringify(body.paths.map(() => ({ status: 200, headers: {}, body: { items: [] } }))));
  } else if (url.startsWith('/moved')) {
    response.writeHead(301, { location: '/about' }).end();
  } else if (request.headers['x-astropress-render'] === 'hooks') {
    response.setHeader('x-astropress-document', '1');
    response.end(JSON.stringify({ results: body.calls.map(() => ({ rendered: cookie })) }));
  } else {
    response.setHeader('x-astropress-document', '1');
    if (!url.startsWith('/checkout')) response.setHeader('x-astropress-public', '1');
    if (url.startsWith('/missing')) response.statusCode = 404;
    response.end(JSON.stringify({ route: null, head: cookie, hooks: {}, preload: [], auth: {}, data: {} }));
  }
});

before(async () => {
  await new Promise<void>((resolve) => wordpress.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(wordpress.address() as AddressInfo).port}`;
  Object.assign(process.env, {
    ASTROPRESS_PHP_URL: origin,
    ASTROPRESS_PROXY_INTERNAL_URL: origin,
    ASTROPRESS_INTERNAL_SECRET: 'secret',
    ASTROPRESS_CACHE: '1',
    ASTROPRESS_CACHE_SETTINGS: JSON.stringify({
      ttl: 60, staleFor: 60, maxSize: 10, bypassCookies: ['language'], versionFile,
    }),
  });
});

after(() => {
  wordpress.close();
  rmSync(directory, { recursive: true });
});

beforeEach(() => {
  changeContent();
  requests = [];
});

function changeContent() {
  writeFileSync(versionFile, String(version += 1));
}

function visit<T>(path: string, cookie: string, callback: (astro: { request: Request }) => Promise<T>) {
  const astro = { request: new Request(`http://localhost:3000${path}`, { headers: { cookie } }) };
  return runWithRequestContext(astro, () => callback(astro));
}

/** Loads a page and returns the cookies it was made for. */
async function pageFor(path: string, cookie = '') {
  const result = await visit(path, cookie, loadWordPressPage);
  return result.kind === 'document' ? result.document.head : result.response.status;
}

test('guests share a page until content changes', async () => {
  await pageFor('/about');
  await pageFor('/about', cart);
  await pageFor('/about?utm_source=mail&gclid=1', '_ga=1');
  assert.equal(requests.length, 1);

  changeContent();
  await pageFor('/about');
  assert.equal(requests.length, 2);
});

test('nothing about the visitor who fills the cache ends up in it', async () => {
  assert.equal(await pageFor('/about', cart), '');
  assert.equal(requests[0]?.headers.cookie, undefined);
});

test('signed-in visitors neither read nor fill the cache', async () => {
  const admin = 'wordpress_logged_in_x=1';
  assert.equal(await pageFor('/about', admin), admin);
  assert.equal(await pageFor('/about'), '');
  assert.equal(await pageFor('/about', admin), admin);
  assert.equal(await pageFor('/about', 'language=sv'), 'language=sv');
});

test('personal pages are made for each visitor', async () => {
  const other = 'astropress_woocommerce_cart_token=y';

  assert.equal(await pageFor('/checkout', cart), cart);
  assert.equal(await pageFor('/checkout', other), other);
  assert.equal(await pageFor('/checkout'), '');
  // Only the first visitor needs a second request, to find out the page is personal.
  assert.equal(requests.length, 4);
});

test('links with a query string run once', async () => {
  await pageFor('/checkout?confirm=1', cart);
  await pageFor('/moved?confirm=2&utm_source=mail', '_ga=1');
  await pageFor('/moved?confirm=3', '_ga=1');
  assert.equal(requests.length, 3);
});

test('missing pages and redirects are not stored', async () => {
  await pageFor('/missing');
  await pageFor('/missing');
  assert.equal(await pageFor('/moved'), 301);
  assert.equal(await pageFor('/moved'), 301);
  assert.equal(requests.length, 4);
});

test('REST reads are shared, and visitors without a cart or login need no request of their own', async () => {
  const load = () => Promise.all([readRestBody('/a'), getCart(), getCurrentUser(), getCurrentCustomer()]);

  await visit('/about', '', load);
  const [, emptyCart, user, customer] = await visit('/about', '_ga=1', load);

  assert.deepEqual([emptyCart, user, customer], [{ items: [] }, null, null]);
  assert.equal(requests.length, 1);
});

test('hook output is shared between guests only', async () => {
  const context = { path: '/about', cacheKey: 'about' } as never;
  const render = (cookie: string) => visit('/about', cookie, () => createHooks(context).action('greeting'));

  assert.equal((await render('wordpress_logged_in_x=1')).rendered, 'wordpress_logged_in_x=1');
  assert.equal((await render(cart)).rendered, cart);
  await render('');
  assert.equal((await render('')).cached, true);
  assert.equal(requests.length, 3);
});

test('tracking parameters are ignored', () => {
  assert.equal(withoutTracking('/a?utm_source=x&page=2&gclid=y'), '/a?page=2');
  assert.equal(withoutTracking('/a?fbclid=y'), '/a');
  assert.equal(withoutTracking('/a'), '/a');
});
