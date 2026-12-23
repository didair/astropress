import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCrossSiteForm } from '../src/wordpress/http/origin.js';

const site = 'https://shop.example';
const form = 'application/x-www-form-urlencoded';

function submit(headers: Record<string, string>, method = 'POST') {
  return isCrossSiteForm(new Request('http://127.0.0.1:4321/_actions/x', { method, headers }), site);
}

test('accepts forms of the site itself, whatever address Astro listens on', () => {
  assert.equal(submit({ origin: site, 'content-type': form }), false);
  assert.equal(submit({ origin: 'http://localhost:3000', host: 'localhost:3000', 'content-type': form }), false);
});

test('refuses forms of other websites and of unknown origin', () => {
  assert.equal(submit({ origin: 'https://evil.example', 'content-type': form }), true);
  assert.equal(submit({ origin: 'https://evil.example' }), true);
  assert.equal(submit({ origin: 'null', 'content-type': form }), true);
  assert.equal(submit({ 'content-type': form }), true);
});

test('leaves requests alone that other websites can not make with a form', () => {
  assert.equal(submit({ origin: 'https://evil.example', 'content-type': 'application/json' }), false);
  assert.equal(submit({ origin: 'https://evil.example' }, 'GET'), false);
});
