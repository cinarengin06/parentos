export const dayLabel=(iso:string)=>iso.split('-').reverse().join('.');
export function offset(day:string,n:number){
  return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}
export function monthGrid(month:string){
  const start=month+'-01';
  const lead=(new Date(start).getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>offset(start,i-lead));
}
export function preparation(title:string,date:string,today:string){
  const subject=title.replace(/\s+/g,' ').trim().slice(0,100);
  return ['Konuları gözden geçir · 15 dk','Örnek soruları çöz · 20 dk','Yanlışları tekrar et · 10 dk']
    .map((action,i)=>({date:offset(date,i-3),title:action+' — '+subject+' ('+dayLabel(date)+')',category:'Ödev'}))
    .filter(item=>item.date>=today);
}
export function reminderAt(date:string,now:number){
  // Istanbul time. Prefer the prior evening, then the morning of the deadline.
  return [offset(date,-1)+'T19:00:00+03:00',date+'T08:00:00+03:00'].map(Date.parse).find(t=>t>now);
}

type PlanRow={status:string;due_date:string|null;category:string;sanitized_text:string};
export type WindowName='Bugün'|'7 gün'|'Takvim';
export function inWindow(date:string|null,today:string,view:WindowName,picked:string){
  if(view==='Takvim') return !picked||picked===date;
  return !!date&&(view==='Bugün'?date<=offset(today,1):date>=today&&date<=offset(today,6));
}
export function groupName(date:string|null,today:string){
  if(!date)return 'Tarihsiz';
  if(date<today)return 'Gecikenler';
  if(date===today)return 'Bugün';
  if(date===offset(today,1))return 'Yarına hazırlık';
  return dayLabel(date);
}
export function studyWeek(rows:PlanRow[],today:string){
  const load=new Map<string,number>();
  const open=rows.filter(r=>r.status==='confirmed'&&r.due_date);
  for(const r of open){
    const day=r.due_date!;
    load.set(day,(load.get(day)||0)+(r.category==='Sınav'?4:1));
  }
  const exams=open.filter(r=>r.category==='Sınav'&&r.due_date!>today&&r.due_date!<=offset(today,6))
    .sort((a,b)=>a.due_date!.localeCompare(b.due_date!));
  const result:ReturnType<typeof preparation>=[];
  let deferred=0;
  for(const exam of exams){
    const end=exam.due_date!;
    const days=Array.from({length:6},(_,i)=>offset(end,i-6)).filter(d=>d>=today);
    const steps=preparation(exam.sanitized_text,end,today);
    const pending=steps.filter(step=>!rows.some(r=>r.category==='Ödev'&&(r.sanitized_text===step.title||r.sanitized_text===step.title.slice(0,-13))&&r.due_date&&r.due_date<end&&r.due_date>=offset(end,-6))&&!result.some(r=>r.title===step.title));
    if(!pending.length)continue;
    if(result.length+pending.length>12){deferred++;continue}
    // Keep each exam's steps in order. Break equal-load ties in favor of nearer days.
    const chosen=days.sort((a,b)=>(load.get(a)||0)-(load.get(b)||0)||b.localeCompare(a))
      .slice(0,pending.length).sort();
    pending.forEach((step,index)=>{
      const date=chosen[index];
      result.push({...step,date});
      load.set(date,(load.get(date)||0)+1);
    });
  }
  return {items:result.sort((a,b)=>a.date.localeCompare(b.date)),deferred,examCount:exams.length};
}
