import test from 'node:test';
import assert from 'node:assert/strict';
import {offset,monthGrid,preparation,reminderAt} from './calendar.ts';
test('Monday-first grid works across a leap day and January boundary',()=>{
 assert.equal(monthGrid('2027-01')[0],'2026-12-28');
 assert.equal(offset('2028-03-01',-1),'2028-02-29');
 assert.equal(monthGrid('2026-02').length,42);
});
test('only future or current prep, no work on exam day',()=>{
 const rows=preparation('Fen','2027-01-02','2026-12-31');
 assert.deepEqual(rows.map(r=>r.date),['2026-12-31','2027-01-01']);
 assert.deepEqual(preparation('Fen','2027-01-02','2027-01-02'),[]);
});
test('Istanbul reminders never schedule in the past',()=>{
 const date='2027-01-01';
 assert.equal(reminderAt(date,Date.parse('2026-12-31T15:00Z')),Date.parse('2026-12-31T16:00Z'));
 assert.equal(reminderAt(date,Date.parse('2026-12-31T17:00Z')),Date.parse('2027-01-01T05:00Z'));
 assert.equal(reminderAt(date,Date.parse('2027-01-01T05:00Z')),undefined);
});
