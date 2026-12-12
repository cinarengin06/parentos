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
