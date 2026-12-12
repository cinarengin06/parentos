import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MockProvider,validGrade} from './ai.ts';
test('grade boundaries',()=>{for(const n of [1,8])assert.equal(validGrade(n),true);for(const n of [0,9,1.5,NaN])assert.equal(validGrade(n),false);});
test('mock does not invent actions',async()=>assert.deepEqual(await new MockProvider().generate('test'),{actions:[]}));
