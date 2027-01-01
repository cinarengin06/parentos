import {offset} from './calendar.ts';

export function weekStart(today:string, day:string){
  const distance=(Date.parse(day)-Date.parse(today))/86400000;
  return offset(today,7*Math.floor(distance/7));
}

type Item={
  status:string; category:string; due_date:string|null; end_date?:string|null; child_id?:string|null;
  sanitized_text:string; details?:{time?:string};
};

export function nextThree<T extends Item>(items:T[],today:string,day:string){
  const end=offset(today,7);
  return items.filter(r=>r.status==='confirmed' && r.due_date && r.due_date>today &&
    r.due_date<=end && !(r.due_date<=day && (r.end_date||r.due_date)>=day))
    .sort((a,b)=>a.due_date!.localeCompare(b.due_date!) ||
      (a.details?.time||'99').padStart(5,'0').localeCompare((b.details?.time||'99').padStart(5,'0')))
    .slice(0,3);
}

type School={events:{from:string;kind:string;title:string}[]};
export function meetingDays(rows:Item[], schools:Record<string,School>, children:string[],today:string){
  const days=new Map<string,Set<string>>();
  function add(date:string|null,kind:string,title:string,child?:string|null){
    if(!date || date<today || !/^20\d\d-\d\d-\d\d$/.test(date))return;
    const text=title.toLocaleLowerCase('tr-TR').replaceAll('ı','i');
    if(!/\bveli(?:ler)?\b/.test(text) || (kind!=='Toplantı' && !/toplant|görüş/.test(text)))return;
    const ids=days.get(date)??new Set<string>();
    for(const id of children)if(!child||id===child)ids.add(id);
    if(ids.size)days.set(date,ids);
  }
  for(const row of rows)if(row.status==='confirmed')
    add(row.due_date,row.category,row.sanitized_text,row.child_id);
  for(const id of children)for(const event of schools[id]?.events??[])
    add(event.from,event.kind,event.title,id);
  return days;
}

export function noteAlerts(days:Map<string,Set<string>>,hasNotes:Set<string>,now:number){
  return [...days].filter(([,ids])=>[...ids].some(id=>hasNotes.has(id)))
    .map(([day])=>({day,time:Date.parse(day+'T07:00:00+03:00')}))
    .filter(a=>a.time>now).sort((a,b)=>a.time-b.time);
}
