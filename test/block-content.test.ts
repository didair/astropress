import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBlockContent } from '../src/wordpress/block-content.js';

const block = (name: string, attributes: object, html: string) => (
  `<!--astropress:block ${name} ${Buffer.from(JSON.stringify(attributes)).toString('base64')}-->${html}<!--/astropress:block-->`
);

test('content without blocks of the project stays in one piece', () => {
  const html = '<!-- a comment --><p>Hi</p>';
  assert.deepEqual(parseBlockContent(html), [html]);
  assert.deepEqual(parseBlockContent(''), []);
});

test('blocks are found inside the HTML of other blocks', () => {
  const html = `<div class="wc">${block('shop/tips', { heading: 'Åäö --> <b>' }, '<i></i>')}</div>`;

  assert.deepEqual(parseBlockContent(html), [
    '<div class="wc">',
    { name: 'shop/tips', attributes: { heading: 'Åäö --> <b>' }, parts: ['<i></i>'] },
    '</div>',
  ]);
});

test('blocks can contain blocks', () => {
  const html = block('shop/outer', {}, `<p>1</p>${block('shop/inner', { id: 1 }, '')}<p>2</p>`) + '<p>3</p>';

  assert.deepEqual(parseBlockContent(html), [
    { name: 'shop/outer', attributes: {}, parts: ['<p>1</p>', { name: 'shop/inner', attributes: { id: 1 }, parts: [] }, '<p>2</p>'] },
    '<p>3</p>',
  ]);
});

test('a marker without a partner loses no content', () => {
  assert.deepEqual(parseBlockContent('a<!--/astropress:block-->b'), ['a', 'b']);
});
