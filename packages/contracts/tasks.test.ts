import test from 'node:test';
import assert from 'node:assert/strict';
import {canToggle,isTask} from './tasks.ts';

test('events, exams and informational items have no completion action',()=>{
  for(const category of ['Sınav','Yarışma','Etkinlik','Toplantı','Program değişikliği','Genel bilgilendirme','Diğer']){
    assert.equal(canToggle({category,status:'confirmed'}),false);
    assert.equal(isTask(category),false);
  }
});
test('preparation, study, payment and permission tasks remain actionable',()=>{
  for(const category of ['Ödev','Malzeme','Proje','Ödeme','İzin ve onay','İzin','Hatırlatma']){
    assert.equal(canToggle({category,status:'confirmed'}),true);
    assert.equal(canToggle({category,status:'dismissed'}),false);
  }
});
test('older completed exams can still be restored',()=>{
  assert.equal(canToggle({category:'Sınav',status:'completed'}),true);
});
