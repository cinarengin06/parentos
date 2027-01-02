import {isOverdueTask} from './tasks.ts';

export const dayLabel=(iso:string)=>iso.split('-').reverse().join('.');
export function offset(day:string,n:number){
  return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}
export function monthGrid(month:string){
  const start=month+'-01';
  const lead=(new Date(start).getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>offset(start,i-lead));
}

export function planTitle(title:string){
  const match=title.match(/^(Konuları gözden geçir|Örnek soruları çöz|Yanlışları tekrar et) · (\d+) dk — (.+) \((\d{2})[.-](\d{2})[.-](\d{4})\)$/);
  if(!match)return title;
  const [,action,minutes,subject,d,m,y]=match;
  const date=new Date(`${y}-${m}-${d}T12:00:00Z`);
  if(!Number.isFinite(date.getTime()) ||
     date.toISOString().slice(0,10)!==`${y}-${m}-${d}`)return title;
  const exam=subject.replace(/\s+(?:yazılısı|yazılı|sınavı|sınav)$/i,'');
  const task=action==='Konuları gözden geçir'?'konu çalış':
    action==='Örnek soruları çöz'?'örnek soru çöz':'yanlışları tekrar et';
  const when=date.toLocaleDateString('tr-TR',{
    day:'numeric',month:'long',timeZone:'UTC'
  });
  const suffix=['ta','ta','ta','da','ta','da','da','ta','de','de','da','ta'][date.getUTCMonth()];
  return `${exam} yazılısı ${task} (${minutes} dk)\nSınav ${when}'${suffix}!`;
}

export function preparation(title:string,date:string,today:string){
  const subject=title.replace(/\s+/g,' ').trim().slice(0,100);
  return ['Konuları gözden geçir · 15 dk','Örnek soruları çöz · 20 dk','Yanlışları tekrar et · 10 dk']
    .map((action,i)=>({date:offset(date,i-3),title:action+' — '+subject+' ('+dayLabel(date)+')',category:'Ödev'}))
    .filter(item=>item.date>=today);
}
export function reminderAt(date:string,now:number){
  // Istanbul time. Prefer the prior evening, then the morning of the deadline.
  return [offset(date,-1)+'T20:00:00+03:00',date+'T07:00:00+03:00'].map(Date.parse).find(t=>t>now);
}

type PlanRow={status:string;due_date:string|null;end_date?:string|null;category:string;sanitized_text:string};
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
export function studyWeek(rows:PlanRow[],today:string,windowStart=today){
  const load=new Map<string,number>();
  const open=rows.filter(r=>r.status==='confirmed'&&r.due_date);
  for(const r of open){
    const day=r.due_date!;
    load.set(day,(load.get(day)||0)+(r.category==='Sınav'?4:1));
  }
  const exams=open.filter(r=>r.category==='Sınav'&&r.due_date!>today&&r.due_date!>=windowStart&&r.due_date!<=offset(windowStart,6))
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
    const chosen=chooseDays(days,pending.length,load,windowStart!==today);
    pending.forEach((step,index)=>{
      const date=chosen[index];
      result.push({...step,date});
      load.set(date,(load.get(date)||0)+1);
    });
  }
  return {items:result.sort((a,b)=>a.date.localeCompare(b.date)),deferred,examCount:exams.length};
}

// Search at most C(6,3) ordered schedules per exam. Minimize existing load
// first, then adjacent study days. Prefer later dates for exact ties.
function chooseDays(days:string[],count:number,load:Map<string,number>,spread:boolean){
 let best:string[]=[],cost=Infinity;
 function visit(start:number,path:string[],score:number){
   if(score>cost)return;
   if(path.length===count){best=path;cost=score;return}
   for(let i=start;i<=days.length-count+path.length;i++){
     const consecutive=spread&&path.length>0&&days[i-1]===path[path.length-1];
     visit(i+1,[...path,days[i]],score+3*(load.get(days[i])||0)+Number(consecutive));
   }
 }
 visit(0,[],0);
 return best;
}

export function familyWeek<T extends PlanRow>(rows:T[],today:string){
 const monday=offset(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7));
 const next=offset(monday,7),end=offset(next,6);
 const current=rows.filter(r=>r.due_date&&r.due_date>=monday&&r.due_date<next&&
   (r.status==='confirmed'||r.status==='completed'));
 const open=rows.filter(r=>r.status==='confirmed');
 const upcoming=open.filter(r=>r.due_date&&r.due_date>=next&&r.due_date<=end)
   .sort((a,b)=>a.due_date!.localeCompare(b.due_date!));
 const days=Array.from({length:7},(_,i)=>{
   const date=offset(next,i);
   return {date,items:upcoming.filter(r=>r.due_date===date)};
 }).filter(d=>d.items.length);
 return {monday,next,end,days,total:current.length,
   finished:current.filter(r=>r.status==='completed').length,
   overdue:open.filter(r=>isOverdueTask(r,today)).length,
   undated:open.filter(r=>!r.due_date).length,
   upcoming:upcoming.length,exams:upcoming.filter(r=>r.category==='Sınav').length};
}
