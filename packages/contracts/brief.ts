import { offset } from './calendar.ts';
import type { Row } from './semantic.ts';
export function briefs(rows: Row[], now: number) {
  const today = new Date(now + 10800000).toISOString().slice(0,10);
  const pending = rows.filter(r=>r.status==='confirmed' && r.due_date);
  return Array.from({length:14},(_,i)=>{
    const day=offset(today,i);
    const due=pending.filter(r=>r.due_date!<=day && day<=(r.end_date||r.due_date!)).length;
    const next=pending.filter(r=>r.due_date===offset(day,1) && ['Sınav','Ödeme','Etkinlik','Proje'].includes(r.category)).length;
    return {day, time:Date.parse(day+'T08:00:00+03:00'), due, next};
  }).filter(b=>b.time>now && (b.due || b.next));
}
