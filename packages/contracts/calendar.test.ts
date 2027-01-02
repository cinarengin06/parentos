import test from 'node:test';
import assert from 'node:assert/strict';
import {offset,monthGrid,preparation,reminderAt,planTitle} from './calendar.ts';
test('Monday-first grid works across a leap day and January boundary',()=>{
 assert.equal(monthGrid('2027-01')[0],'2026-12-28');
 assert.equal(offset('2028-03-01',-1),'2028-02-29');
 assert.equal(monthGrid('2026-02').length,42);
});
test('only future or current prep, no work on exam day',()=>{
 const rows=preparation('Fen','2027-01-02','2026-12-31');
 assert.deepEqual(rows.map(r=>r.date),['2026-12-31','2027-01-01']);
 assert.deepEqual(preparation('Fen','2027-01-02','2027-01-02'),[]);
});
test('Istanbul reminders never schedule in the past',()=>{
 const date='2027-01-01';
 assert.equal(reminderAt(date,Date.parse('2026-12-31T15:00Z')),Date.parse('2026-12-31T17:00Z'));
 assert.equal(reminderAt(date,Date.parse('2026-12-31T17:00Z')),Date.parse('2027-01-01T04:00Z'));
 assert.equal(reminderAt(date,Date.parse('2027-01-01T04:00Z')),undefined);
});
import {inWindow,studyWeek,groupName} from './calendar.ts';
const today='2026-12-30';
const task=(n:number,category='Sınav',title='Fen')=>({category,status:'confirmed',due_date:offset(today,n),sanitized_text:title});
test('today highlights backlog and tomorrow, week excludes past and undated',()=>{
 assert.ok(inWindow('2026-12-29',today,'Bugün',''));
 assert.equal(groupName('2026-12-31',today),'Yarına hazırlık');
 assert.ok(!inWindow('2027-01-01',today,'Bugün',''));
 assert.ok(inWindow('2027-01-05',today,'7 gün',''));
 assert.ok(!inWindow('2027-01-06',today,'7 gün',''));
 assert.ok(!inWindow(null,today,'7 gün',''));
 assert.ok(inWindow(null,today,'Takvim',''));
});
test('prefers lighter days, excludes completed exams, keeps deadlines unchanged',()=>{
 const rows=[task(5),task(4,'Ödev'),{...task(4),status:'completed'},task(8)];
 const copy=JSON.stringify(rows);
 const plan=studyWeek(rows,today);
 assert.equal(plan.examCount,1);
 assert.deepEqual(plan.items.map(i=>i.date),[1,2,3].map(n=>offset(today,n)));
 assert.equal(JSON.stringify(rows),copy);
 const saved=plan.items.map(i=>({...task(0,'Ödev',i.title),due_date:i.date}));
 assert.equal(studyWeek([...rows,...saved],today).items.length,0);
});
test('two simultaneous exams share available days without stacking where possible',()=>{
 const plan=studyWeek([task(6),task(6,'Sınav','Türkçe')],today);
 assert.equal(new Set(plan.items.map(i=>i.date)).size,6);
 assert.equal(studyWeek([task(1)],today).items.length,1);
 assert.equal(studyWeek([task(0)],today).items.length,0);
 const busy=studyWeek(Array.from({length:5},(_,i)=>task(5,'Sınav','Ders '+i)),today);
 assert.equal(busy.deferred,1);
 assert.equal(busy.items.length,12);
});
test('same subject with two deadlines has distinct study steps',()=>{
 const plan=studyWeek([task(4),task(6)],today);
 assert.equal(new Set(plan.items.map(row=>row.title)).size,6);
});

import {familyWeek} from './calendar.ts';
import {isPastEvent,isOverdueTask} from './tasks.ts';
test('weekly review counts by due week, keeps undated and overdue separate',()=>{
 const r=familyWeek([task(-3,'Ödev'),task(-2,'Ödeme'),task(-4,'Sınav'),{...task(4),status:'completed'},task(5),task(11,'İzin'),
  task(12),{...task(7),status:'completed'},{...task(2),due_date:null}],today);
 assert.deepEqual([r.monday,r.next,r.end],['2026-12-28','2027-01-04','2027-01-10']);
 assert.deepEqual([r.total,r.finished,r.overdue,r.undated,r.upcoming,r.exams],[2,1,2,1,2,1]);
 assert.deepEqual(r.days.map(d=>d.date),[r.next,r.end]);
});
test('past events are not overdue tasks',()=>{
 const pastExam=task(-1,'Sınav'),pastMeeting=task(-1,'Toplantı'),pastTask=task(-1,'Ödev');
 assert.equal(isPastEvent(pastExam,today),true);
 assert.equal(isPastEvent(pastMeeting,today),true);
 assert.equal(isOverdueTask(pastExam,today),false);
 assert.equal(isOverdueTask(pastTask,today),true);
 assert.equal(isPastEvent(pastTask,today),false);
 assert.equal(isPastEvent(task(0),today),false);
 assert.equal(isPastEvent({...pastExam,end_date:today},today),false);
 assert.equal(isOverdueTask({...pastTask,end_date:today},today),false);
 assert.equal(isPastEvent({...pastExam,due_date:null},today),false);
});
test('Monday exam can start preparation on Sunday and never before today',()=>{
 const sunday=offset(today,4);
 const rows=[task(5),task(12)];
 const plan=studyWeek(rows,sunday,familyWeek(rows,sunday).next);
 assert.equal(plan.examCount,1);
 assert.deepEqual(plan.items.map(i=>i.date),[sunday]);
 assert.equal(familyWeek([],offset(sunday,1)).next,'2027-01-11');
});
test('next week spreads work when possible and skips saved steps',()=>{
 const rows=[task(10)];
 const start=familyWeek(rows,today).next;
 const plan=studyWeek(rows,today,start);
 assert.deepEqual(plan.items.map(i=>i.date),[5,7,9].map(n=>offset(today,n)));
 const saved=plan.items.map(i=>({...task(0,'Ödev',i.title),due_date:i.date}));
 assert.equal(studyWeek([...rows,...saved],today,start).items.length,0);
});

test('exam preparation uses readable Turkish titles',()=>{
  assert.equal(
    planTitle('Konuları gözden geçir · 10 dk — Matematik (05.01.2027)'),
    "Matematik yazılısı konu çalış (10 dk)\\nSınav 5 Ocak'ta!".replace('\\n','\n')
  );
});

test('exam title does not repeat exam suffix',()=>{
  assert.equal(
    planTitle('Konuları gözden geçir · 15 dk — Matematik yazılısı (05.01.2027)'),
    "Matematik yazılısı konu çalış (15 dk)\\nSınav 5 Ocak'ta!".replace('\\n','\n')
  );
});

test('ordinary task titles remain unchanged',()=>{
  const title='Kitap oku (05.01.2027)';
  assert.equal(planTitle(title),title);
});

test('invalid exam dates remain unchanged',()=>{
  const title='Konuları gözden geçir · 10 dk — Fen (31.02.2027)';
  assert.equal(planTitle(title),title);
});
