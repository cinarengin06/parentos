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
