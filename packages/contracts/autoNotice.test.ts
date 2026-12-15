import test from 'node:test';
import assert from 'node:assert/strict';
import { autoNotice } from './autoNotice.ts';
import { analyze, sampleNotice } from './semantic.ts';

test('automatic analysis sends masked text exactly once only when enabled', async () => {
  const calls: string[] = [];
  const request = async (s: string) => { calls.push(s); return analyze(sampleNotice); };
  const input = 'Deniz için test@example.org adresine yaz.';
  assert.equal((await autoNotice(input, ['Deniz'], false, request)).remote, false);
  assert.equal(calls.length, 0);
  assert.equal((await autoNotice(input, ['Deniz'], true, request)).remote, true);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(calls[0], /Deniz|example/);
});

test('quota and invalid reports fall back locally without retry', async () => {
  for (const quota of [true, false]) {
    let calls = 0;
    const result = await autoNotice(sampleNotice, [], true, async () => {
      calls++;
      if (quota) throw Error('DEMO_LIMIT');
      return {};
    });
    assert.equal(calls, 1);
    assert.equal(result.remote, false);
    assert.equal(result.warning.includes('kota'), quota);
    assert.deepEqual(result.doc, await analyze(sampleNotice));
  }
});
