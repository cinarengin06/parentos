import { radar } from './radar.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
test('opportunities respect grade, deadline and interest',()=>{
 assert.equal(radar('2027-02-10',6,'Bilim').length,1);
 assert.equal(radar('2027-02-11',6,'Bilim').length,0);
 assert.equal(radar('2027-02-10',3,'Bilim').length,0);
});
