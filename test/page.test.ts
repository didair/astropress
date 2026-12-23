import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import { getAuthContext } from '../src/wordpress/auth.js';
import { runWithRequestContext } from '../src/wordpress/context.js';
import { createHooks } from '../src/wordpress/hooks.js';
import { readRestBody } from '../src/wordpress/http/rest.js';
import { loadWordPressPage } from '../src/wordpress/page/load-page.js';
import { createTemplateContext, templateCandidates } from '../src/wordpress/templates.js';
import { getCart } from '../src/woocommerce/index.js';

const route = {
  found: true,
  kind: 'page',
  slug: 'about',
  postType: 'page',
  item: { id: 7, type: 'page', slug: 'about', title: { rendered: 'About' }, content: { rendered: '<p>Hi</p>' } },
};

const page = {
  route,
  language: 'sv-SE',
  bodyClass: 'page',
  head: '<title>About</title>',
  bodyOpen: '',
  footer: '<script></script>',
  hooks: { my_banner: 'Sale!' },
  preload: [{ path: '/astropress/v1/menus', status: 200, headers: {}, body: { menus: [] } }],
  data: {},
  auth: { loggedIn: false, user: null, loginUrl: '/wp-login.php' },
};

interface RecordedRequest {
  method: string;
  url: string;
  headers: IncomingMessage['headers'];
  body: any;
}

let requests: RecordedRequest[] = [];

const wordpress = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString()) : undefined;
  const url = request.url ?? '';
  requests.push({ method: request.method ?? '', url, headers: request.headers, body });

  if (url === '/old/') {
    response.writeHead(301, { location: 'http://localhost:3000/about/' }).end();
  } else if (url.includes('/batch')) {
    response.end(JSON.stringify(body.paths.map((path: string) => ({ status: 200, headers: {}, body: { path } }))));
  } else if (url.endsWith('/cart')) {
    response.writeHead(200, { 'cart-token': 'token' }).end(JSON.stringify({ items: [] }));
  } else if (request.headers['x-astropress-render'] === 'hooks') {
    response.setHeader('x-astropress-document', '1');
    response.end(JSON.stringify({ results: body.calls.map((call: any) => ({ rendered: call.hook, value: call.value })) }));
  } else {
    const found = url === '/about/';
    response.writeHead(found ? 200 : 404, { 'x-astropress-document': '1', 'set-cookie': ['a=1', 'b=2'] });
    response.end(JSON.stringify(found ? page : { ...page, route: null }));
  }
});

before(async () => {
  await new Promise<void>((resolve) => wordpress.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(wordpress.address() as AddressInfo).port}`;
  process.env.ASTROPRESS_PHP_URL = origin;
  process.env.ASTROPRESS_PROXY_INTERNAL_URL = origin;
  process.env.ASTROPRESS_INTERNAL_SECRET = 'secret';
  process.env.ASTROPRESS_CACHE = '0';
});

after(() => wordpress.close());
beforeEach(() => { requests = []; });

function visit<T>(path: string, callback: (astro: { request: Request; response: { headers: Headers } }) => Promise<T>, cookie = '') {
  const astro = {
    request: new Request(`http://localhost:3000${path}`, { headers: { cookie } }),
    response: { headers: new Headers() },
  };
  return runWithRequestContext(astro, () => callback(astro));
}

const about = createTemplateContext(route as never, { path: '/about/' });

test('a page needs one WordPress request', async () => {
  await visit('/about/', async (astro) => {
    const result = await loadWordPressPage(astro);
    const hooks = createHooks(about);

    assert.equal(result.kind, 'document');
    assert.deepEqual(await readRestBody('/astropress/v1/menus'), { menus: [] });
    assert.equal((await getAuthContext()).loggedIn, false);
    assert.equal((await hooks.action('wp_head')).rendered, page.head);
    assert.equal((await hooks.action('my_banner')).rendered, 'Sale!');
    assert.deepEqual(astro.response.headers.getSetCookie(), ['a=1', 'b=2']);
  });

  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.headers['x-astropress-internal-secret'], 'secret');
});

test('unknown pages keep the 404 status and the page around them', async () => {
  const result = await visit('/missing/', loadWordPressPage);

  assert.ok(result.kind === 'document');
  assert.equal(result.document.status, 404);
  assert.equal(result.document.route, null);
  assert.equal(result.document.footer, page.footer);
});

test('redirects from WordPress are passed on', async () => {
  const result = await visit('/old/', loadWordPressPage);

  assert.ok(result.kind === 'response');
  assert.equal(result.response.status, 301);
  assert.equal(result.response.headers.get('location'), 'http://localhost:3000/about/');
});

test('a path can not point the request at another host', async () => {
  const result = await visit('//example.com/x', loadWordPressPage);

  assert.equal(result.kind, 'document');
  assert.equal(requests[0]?.url, '/example.com/x');
});

test('uncaptured hooks share one request', async () => {
  await visit('/about/', async () => {
    const hooks = createHooks(about);
    const [action, filter] = await Promise.all([hooks.action('first'), hooks.filter('second', 'value')]);

    assert.equal(action.rendered, 'first');
    assert.equal(filter.value, 'value');
  });

  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.body.calls.length, 2);
});

test('REST reads are batched without cookies, while the cart keeps them', async () => {
  await visit('/about/', async (astro) => {
    await Promise.all([readRestBody('/a'), readRestBody('/b'), getCart()]);
    assert.match(astro.response.headers.get('set-cookie') ?? '', /cart_token=token/);
  }, 'astropress_woocommerce_cart_token=x');

  const batch = requests.find(({ url }) => url.includes('/batch'));
  const cart = requests.find(({ url }) => url.endsWith('/cart'));

  assert.equal(requests.length, 2);
  assert.deepEqual(batch?.body.paths, ['/a', '/b']);
  assert.equal(batch?.headers.cookie, undefined);
  assert.equal(cart?.headers.cookie, 'astropress_woocommerce_cart_token=x');
});

test('templates follow the WordPress hierarchy', () => {
  assert.deepEqual(templateCandidates({ ...route, isFrontPage: true } as never), [
    'pages/front-page.astro',
    'pages/page-about.astro',
    'pages/default.astro',
  ]);
});
