import test from 'node:test';
import assert from 'node:assert/strict';
import {history,sameEntry,cleanNote,type Observation} from './growth.ts';
const item:Observation={id:'1',child_id:'a',domain:'academic',observed_on:'2026-12-12',note:'Yeni bir kitap seçti.'};
test('separate timelines by child, domain and inclusive date',()=>{
 const rows:Observation[]=[{...item,id:'2',observed_on:'2026-12-10'},{...item,child_id:'b'},item,{...item,id:'3',domain:'physical'}];
 assert.deepEqual(history(rows,'a','academic','2026-12-10').map(r=>r.id),['1','2']);
 assert.deepEqual(history(rows,'a',null,'2026-12-11').map(r=>r.id),['1','3']);
 assert.equal(rows[0].id,'2');
});
test('avoid accidental repeat but allow identical notes for distinct dates or children',()=>{
 assert.equal(cleanNote('  \n '),'');
 assert.ok(sameEntry(item,{...item,note:'Yeni  bir\nkitap seçti. '}));
 assert.ok(!sameEntry(item,{...item,observed_on:'2026-12-11'}));
 assert.ok(!sameEntry(item,{...item,child_id:'b'}));
});

import {meetingExamples,domains} from './growth.ts';
test('meeting includes only the latest example per area within both boundaries',async()=>{
 const rows:Observation[]=[{...item,child_id:'b'},{...item,observed_on:'2026-12-13'},item,
 {...item,id:'older'}, {...item,id:'2',domain:'social',observed_on:'2026-11-13'},
 {...item,domain:'physical',observed_on:'2026-11-12'}];
 const examples=await meetingExamples('a','2026-11-13','2026-12-12',async()=>rows);
 assert.deepEqual(examples.map(x=>x.id),['1','2']);
});
test('meeting checks all areas even when the first page contains only academic notes',async()=>{
 const calls:string[]=[];
 const result=await meetingExamples('a','2026-11-13','2026-12-12',async area=>{
   calls.push(area);
   return area==='personal'?[{...item,domain:area}]:[];
 });
 assert.deepEqual(calls,domains);
 assert.equal(result[0].domain,'personal');
});
test('empty meeting and failed fetch are distinct',async()=>{
 assert.deepEqual(await meetingExamples('a','','2026-12-12',async()=>[]),[]);
 await assert.rejects(meetingExamples('a','','2026-12-12',async()=>{throw Error('offline')}),/offline/);
});
