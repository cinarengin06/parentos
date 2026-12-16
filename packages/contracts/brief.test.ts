import test from 'node:test';
import assert from 'node:assert/strict';
import { briefs } from './brief.ts';
test('morning summaries skip past times, completed and quiet days',()=>{
 const row={id:'1',status:'confirmed',category:'Sınav',due_date:'2026-12-18',sanitized_text:'private'};
 const result=briefs([row,{...row,status:'completed'}],Date.parse('2026-12-16T06:00:00Z'));
 assert.deepEqual(result.map(b=>[b.day,b.due,b.next]),[['2026-12-17',0,1],['2026-12-18',1,0]]);
 assert.equal(briefs([row],Date.parse('2026-12-18T05:01:00Z')).length,0);
});
