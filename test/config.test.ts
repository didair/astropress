import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDatabaseAddress } from '../src/config.js';

test('the database host may include a port', () => {
  assert.deepEqual(parseDatabaseAddress('db:3307', 3306), { host: 'db', port: 3307 });
  assert.deepEqual(parseDatabaseAddress(' db ', 3306), { host: 'db', port: 3306 });
  assert.deepEqual(parseDatabaseAddress('::1', 3306), { host: '::1', port: 3306 });
});
