import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RequestBatcher } from '../src/wordpress/http/request-batcher.js';

function createBatcher(options: { maxBatchSize?: number; dispatch?: (inputs: string[]) => Promise<string[]> } = {}) {
  const batches: string[][] = [];
  const batcher = new RequestBatcher<string, string>({
    keyOf: (input) => input,
    maxBatchSize: options.maxBatchSize,
    dispatch: async (inputs) => {
      batches.push(inputs);
      return options.dispatch ? options.dispatch(inputs) : inputs.map((input) => input.toUpperCase());
    },
  });

  return { batcher, batches };
}

test('combines requests made at the same moment and removes duplicates', async () => {
  const { batcher, batches } = createBatcher();
  const results = await Promise.all(['a', 'b', 'a'].map((input) => batcher.load(input)));

  assert.deepEqual(results, ['A', 'B', 'A']);
  assert.deepEqual(batches, [['a', 'b']]);
});

test('combines requests that start after an awaited promise', async () => {
  const { batcher, batches } = createBatcher();
  const late = async () => {
    await Promise.resolve();
    return batcher.load('b');
  };

  await Promise.all([batcher.load('a'), late()]);
  assert.equal(batches.length, 1);
});

test('answers primed and repeated requests from memory', async () => {
  const { batcher, batches } = createBatcher();
  batcher.prime('a', 'primed');

  assert.equal(await batcher.load('a'), 'primed');
  await batcher.load('b');
  await batcher.load('b');
  assert.deepEqual(batches, [['b']]);
});

test('splits large batches', async () => {
  const { batcher, batches } = createBatcher({ maxBatchSize: 2 });
  await Promise.all(['a', 'b', 'c'].map((input) => batcher.load(input)));

  assert.deepEqual(batches, [['a', 'b'], ['c']]);
});

test('rejects every request in a failed batch and allows a retry', async () => {
  let fail = true;
  const { batcher } = createBatcher({
    dispatch: async (inputs) => {
      if (fail) throw new Error('offline');
      return inputs;
    },
  });

  const results = await Promise.allSettled([batcher.load('a'), batcher.load('b')]);
  assert.deepEqual(results.map(({ status }) => status), ['rejected', 'rejected']);

  fail = false;
  assert.equal(await batcher.load('a'), 'a');
});
