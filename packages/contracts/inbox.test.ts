import test from 'node:test';
import assert from 'node:assert/strict';
import {asISO,suggest,classify} from './inbox.ts';
test('explicit dates, multiple tasks and ambiguous dates',()=>{
 const items=suggest('15 Aralık 2026 izin formunu imzalayın. Karton getirin.\nYarın sınav var.');
 assert.deepEqual(items.map(i=>i.category),['İzin','Malzeme','Etkinlik']);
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
