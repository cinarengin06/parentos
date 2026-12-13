import test from 'node:test';
import assert from 'node:assert/strict';
import {asISO,suggest,classify} from './inbox.ts';
test('explicit dates, multiple tasks and ambiguous dates',()=>{
 const items=suggest('15 Aralık 2026 izin formunu imzalayın. Karton getirin.\nYarın sınav var.');
 assert.deepEqual(items.map(i=>i.category),['İzin','Malzeme','Sınav']);
 assert.deepEqual(items.map(i=>asISO(i.date)),['2026-12-15',null,null]);
 assert.equal(suggest('12/01/2027 ve 13/01/2027')[0].date,'');
 assert.equal(asISO('29.02.2027'),null);
 assert.equal(asISO('29.02.2028'),'2028-02-29');
});
test('mask contact details and abstain for unknowns',()=>{
 assert.equal(classify('Merak'), 'Diğer');
 assert.ok(!suggest('a@example.com +90 555 123 45 67')[0].title.includes('555'));
});
test('keep grade ordinals intact and separate consecutive dated tasks',()=>{
 const items=suggest('6. sınıf için 18 Aralık 2026 gezi. 19 Aralık 2026 karton getirin.');
 assert.equal(items.length,2);
 assert.equal(items[0].title,'6. sınıf için 18 Aralık 2026 gezi');
 assert.equal(asISO(items[1].date),'2026-12-19');
});
test('require review for incomplete, relative, invalid and range dates',()=>{
 for(const value of ['Yarın gezi','18 Aralık izin','31.02.2027 sınav','15-17 Mart 2027 gezi','Cuma izin formu','Yarın ödeme, gezi 20 Mart 2027']){
   const [draft]=suggest(value);
   assert.equal(draft.date,'');
   assert.ok(draft.warning);
 }
 assert.equal(suggest('Karton getirin')[0].warning,'');
});
test('exams are distinct from events and written consent',()=>{
 for(const s of ['FEN SINAVI','Matematik yazılısı','İngilizce quiz','Deneme sınavımız','LGS']) assert.equal(classify(s),'Sınav');
 assert.equal(classify('Yazılı izin formu gerekiyor'),'İzin');
 assert.equal(classify('Müze gezisi'),'Etkinlik');
 assert.equal(classify('Deneme yazma ödevi'),'Ödev');
});
import {dailySummary} from './inbox.ts';
test('WhatsApp sender and message date never become a task deadline',()=>{
 const [a,b]=suggest('[12.12.2026 09:11:42] Öğretmen: 16 Aralık 2026 fen sınavı\n12/12/26, 14:00 - Veli: Yarın gezi');
 assert.equal(a.category,'Sınav');
 assert.equal(asISO(a.date),'2026-12-16');
 assert.equal(a.title,'16 Aralık 2026 fen sınavı');
 assert.equal(b.title,'Yarın gezi');
 assert.ok(b.warning);
});
test('summary includes seven calendar days, excludes completed tasks',()=>{
 const rows=['2027-01-07','2026-12-31','2027-01-01','2027-01-06',null].map(due_date=>({due_date,status:'confirmed',category:'Sınav',sanitized_text:String(due_date)}));
 rows.push({...rows[1], status:'completed'});
 assert.deepEqual(dailySummary(rows,'2026-12-31'),{today:1,overdue:0,undated:1,exams:3,nextExam:'2026-12-31'});
});

import {reviseDeadline} from './inbox.ts';
test('editing a deadline removes the old date without overwriting unrelated references',()=>{
 for(const prefix of ['17.12.2026','17 Aralık 2026']){
   const [draft]=suggest(prefix+' Matematik yazılısı');
   assert.equal(reviseDeadline(draft,'18.12.2026').title,'Matematik yazılısı');
   assert.equal(reviseDeadline(draft,'17/12/2026').title,draft.title);
   const custom={...draft,title:'20.12.2026 tarihli etkinlik için izin'};
   assert.equal(reviseDeadline(custom,'').title,custom.title);
 }
});
