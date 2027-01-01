import test from 'node:test';
import assert from 'node:assert/strict';
import {clockTime,normalizeClock,eventReminderAt,defaultReminderAt,hasDefaultReminder} from './notifications.ts';

test('time defaults to 00:00 and accepts a clock selected by the user',()=>{
 assert.equal(clockTime(undefined),'00:00');
 assert.equal(clockTime('9.30'),'09:30');
 assert.equal(clockTime('14:05'),'14:05');
 assert.equal(normalizeClock('25:10'),undefined);
 assert.equal(normalizeClock('9:80'),undefined);
});
test('personal reminder intervals are anchored to the selected Istanbul event time',()=>{
 const day='2027-01-05',clock='10:30';
 assert.equal(eventReminderAt(day,clock,15),Date.parse('2027-01-05T10:15:00+03:00'));
 assert.equal(eventReminderAt(day,clock,30),Date.parse('2027-01-05T10:00:00+03:00'));
 assert.equal(eventReminderAt(day,clock,60),Date.parse('2027-01-05T09:30:00+03:00'));
 assert.equal(eventReminderAt(day,clock,360),Date.parse('2027-01-05T04:30:00+03:00'));
 assert.equal(eventReminderAt(day,clock,1440),Date.parse('2027-01-04T10:30:00+03:00'));
 assert.equal(eventReminderAt(null,clock,15),undefined);
 assert.equal(eventReminderAt(day,clock,20),undefined);
});
test('automatically remind only exams and meetings one day in advance',()=>{
 assert.equal(hasDefaultReminder('Sınav'),true);
 assert.equal(hasDefaultReminder('Toplantı'),true);
 for(const kind of ['Ödev','Proje','Ödeme','Etkinlik','Hatırlatma'])assert.equal(hasDefaultReminder(kind),false);
 assert.equal(defaultReminderAt('2027-01-05','14:30'),Date.parse('2027-01-04T14:30:00+03:00'));
 assert.equal(defaultReminderAt('2027-01-01','00:00'),Date.parse('2026-12-31T07:00:00+03:00'));
 assert.equal(defaultReminderAt('2027-01-05'),Date.parse('2027-01-04T07:00:00+03:00'));
});
