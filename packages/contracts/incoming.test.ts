import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedText } from './incoming.ts';

test('share keeps Turkish text and distinguishes browser links', () => {
  assert.equal(sharedText(' https://example.org/okul?q=1 ').linkOnly,true);
  assert.deepEqual(sharedText(' Cuma gezi\n750 TL https://example.org '),
    {text:'Cuma gezi\n750 TL https://example.org',linkOnly:false});
  assert.throws(() => sharedText(' '));
  assert.throws(() => sharedText('a'.repeat(20001)));
});
