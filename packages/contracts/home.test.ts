import test from 'node:test';
import assert from 'node:assert/strict';
import {meetingDays,upcomingWeek,noteAlerts,homeWeekDay} from './home.ts';
const today='2027-01-01';
const item={status:'confirmed',category:'Toplantı',due_date:'2027-01-03',child_id:'a',sanitized_text:'VELİ TOPLANTISI'};
test('home stays fixed on today and the next six days',()=>{
  assert.equal(homeWeekDay(today,'2026-12-31'),today);
  assert.equal(homeWeekDay(today,'2027-01-07'),'2027-01-07');
  assert.equal(homeWeekDay(today,'2027-01-08'),today);
  assert.equal(homeWeekDay('2026-12-29','2027-01-03'),'2027-01-03');
});
test('upcoming plans include selected date and exclude today and completed tasks',()=>{
  const rows=[9,6,3,2,5,1,7,4].map(d=>({...item,due_date:'2027-01-0'+d,status:d===4?'done':'confirmed'}));
  assert.deepEqual(upcomingWeek(rows,today).slice(0,3).map(r=>r.due_date),['2027-01-02','2027-01-03','2027-01-05']);
});
test('meetings use matching notes only and one alert per day at 07:00 Istanbul',()=>{
  const school={a:{events:[{from:item.due_date,title:'Veli görüşmesi',kind:'Etkinlik'}]}};
  const days=meetingDays([item,{...item,due_date:'2027-01-04',sanitized_text:'Proje toplantısı'}],school,['a','b'],today);
  const time=Date.parse('2027-01-03T04:00Z');
  assert.deepEqual(noteAlerts(days,new Set(['b']),0),[]);
  assert.deepEqual(noteAlerts(days,new Set(['a']),0),[{day:item.due_date,time}]);
  assert.deepEqual(noteAlerts(days,new Set(['a']),time),[]);
  assert.equal(meetingDays([{...item,status:'done'}],{},['a'],today).size,0);
  assert.equal(meetingDays([],school,['a'],today).size,1);
});
test('multi-day plans stay in the list, same-day tasks sort by time',()=>{
  const rows=[{...item,end_date:'2027-01-05'},...['12:00','9:00'].map(time=>({...item,due_date:'2027-01-06',details:{time}}))];
  assert.deepEqual(upcomingWeek(rows,today).map(r=>'details' in r?r.details.time:null),[null,'9:00','12:00']);
});
test('family meetings and calendar-only meetings respect saved notes',()=>{
  const days=meetingDays([{...item,child_id:null,sanitized_text:'VELI TOPLANTISI'}],{},['a','b'],today);
  assert.equal(noteAlerts(days,new Set(['b']),0).length,1);
  assert.equal(noteAlerts(days,new Set(),0).length,0);
});

test('upcoming window includes day seven and advances at midnight',()=>{
  const dates=['2027-01-01','2027-01-02','2027-01-08','2027-01-09'];
  const rows=dates.map(due_date=>({...item,due_date}));
  assert.deepEqual(upcomingWeek(rows,today).map(r=>r.due_date),dates.slice(1,3));
  assert.deepEqual(upcomingWeek(rows,dates[1]).map(r=>r.due_date),dates.slice(2));
});
