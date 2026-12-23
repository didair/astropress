import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasPersonalCookies, isLoggedInCookie, readCookie } from '../src/wordpress/http/cookies.js';
import { normalizeRestPath } from '../src/wordpress/http/rest.js';
import { toRestQuery } from '../src/woocommerce/store-api.js';

test('equal REST requests get the same path', () => {
  const expected = '/wc/store/v1/products?per_page=1&slug=lamp';

  assert.equal(normalizeRestPath('/wc/store/v1/products', { slug: 'lamp', per_page: 1 }), expected);
  assert.equal(normalizeRestPath('wp-json/wc/store/v1/products?slug=lamp&per_page=1'), expected);
  assert.equal(normalizeRestPath('/wc/store/v1/products', { per_page: 1, slug: 'lamp', page: undefined }), expected);
});

test('Store API queries use the names WooCommerce expects', () => {
  assert.deepEqual(toRestQuery({ perPage: 4, include: [1, 2] }), { per_page: 4, include: '1,2' });
});

test('recognises cookies that belong to one visitor', () => {
  assert.equal(hasPersonalCookies('theme=dark; wordpress_logged_in_abc=1'), true);
  assert.equal(hasPersonalCookies('astropress_woocommerce_cart_token=x'), true);
  assert.equal(hasPersonalCookies('_ga=1; wordpress_test_cookie=1'), false);
  assert.equal(isLoggedInCookie('astropress_woocommerce_cart_token=x'), false);
});

test('reads cookie values', () => {
  assert.equal(readCookie('a=1; b=x%3Dy=z', 'b'), 'x=y=z');
  assert.equal(readCookie('a=%E0%A4%A', 'a'), '%E0%A4%A');
  assert.equal(readCookie('ab=1', 'b'), undefined);
});
