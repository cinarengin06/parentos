import type {Selection} from '../../../packages/contracts/semantic';
import {offset} from '../../../packages/contracts/calendar';
function nextMonth(day:string,n:number){
 const d=new Date(day+'T12:00:00Z'), original=d.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(original,last));
 return d.toISOString().slice(0,10);
}
export function occurrences(item:Selection,limit=8):Selection[]{
 if(!item.recurrence||!item.date||item.target)return [item];
 const end=item.end?(Date.parse(item.end)-Date.parse(item.date))/86400000:0;
 return Array.from({length:limit},(_,n)=>{
  const date=item.recurrence==='monthly'?nextMonth(item.date!,n):offset(item.date!,n*(item.recurrence==='weekly'?7:1));
  return {...item,date,end:item.end?offset(date,end):undefined,sourceKey:item.sourceKey?item.sourceKey+':'+date:undefined};
 }).filter(i=>!item.recurrenceUntil||i.date!<=item.recurrenceUntil);
}
