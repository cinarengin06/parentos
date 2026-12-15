import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, type Row } from './semantic.ts';
import { overlaps, repeated, reviewNotice, weekdayOptions } from './review.ts';

const text = 'Cuma günü okul gezimiz var. 750 TL yatırılması gerekiyor. Çocuklar yanlarına yedek kıyafet alsınlar.';
test('trip asks for Friday and payment date and includes spare clothes once',async()=>{
  const doc = await analyze(text);
  const result = reviewNotice(doc,text);
  assert.equal(result.weekday,'cuma');
  assert.deepEqual(weekdayOptions('cuma','2026-12-15'),['2026-12-18','2026-12-25']);
  assert.deepEqual(result.actions.map(a=>a.category),['Etkinlik','Ödeme','Malzeme']);
  assert.equal(result.actions[1].amount,'750 TL');
  assert.match(result.actions[2].title,/kıyafet/);
  const guessed = result.actions.map(a=>({...a,date:'2026-12-18'}));
  const again = reviewNotice({...doc,actions:guessed},text);
  assert.equal(again.actions.length,3);
  assert.equal(again.actions[0].date,null);
  assert.equal(again.actions[1].date,null);
  assert.equal(reviewNotice(doc,text+' Gezi iptal edildi.').actions.length,doc.actions.length);
  assert.equal(reviewNotice(doc,'18 Aralık 2026 Cuma günü gezi').weekday,undefined);
});
test('date ranges and repeated notices respect student, status and category',()=>{
  const row: Row={id:'1',child_id:'a',category:'Sınav',sanitized_text:'Fen',due_date:'2026-12-17',end_date:'2026-12-19',status:'confirmed',details:{sourceKey:'hash'}};
  const event={title:'Gezi',category:'Etkinlik' as const,date:'2026-12-18',child_id:'a'};
  assert.equal(overlaps(event,[row]).length,1);
  assert.equal(overlaps({...event,child_id:'b'},[row]).length,0);
  assert.equal(overlaps({...event,target:'1'},[row]).length,0);
  assert.equal(overlaps(event,[{...row,status:'completed'}]).length,0);
  assert.ok(repeated([row],'a','hash','Sınav'));
  assert.ok(!repeated([row],'b','hash','Sınav'));
  assert.ok(!repeated([row],'a','hash','Ödeme'));
});
