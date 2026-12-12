import test from 'node:test';
import assert from 'node:assert/strict';
import { familyInput, validEmail, validToken } from './onboarding.ts';
test('email and verification code formats',()=>{
  assert.ok(validEmail(' parent@example.test '));
  assert.ok(!validEmail('a @b.c'));
  assert.ok(validToken('012345') && validToken('01234567'));
  assert.ok(!validToken('12a456') && !validToken('12345'));
});
test('requires explicit grade and nonempty names',()=>{
  for(const grade of [0,1.1,9,NaN]) assert.equal(familyInput('A','B',grade),null);
  assert.equal(familyInput('A',' ',6),null);
  assert.equal(familyInput(' ','B',6),null);
  assert.deepEqual(familyInput(' A ',' B ',8),{p_name:'A',p_child:'B',p_grade:8});
});
