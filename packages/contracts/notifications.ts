import {offset} from './calendar.ts';

export const reminderOptions=[
 {minutes:15,label:'15 dk önce'},
 {minutes:30,label:'30 dk önce'},
 {minutes:60,label:'1 saat önce'},
 {minutes:360,label:'6 saat önce'},
 {minutes:1440,label:'1 gün önce'},
] as const;

export function normalizeClock(value?:string|null){
 const match=value?.trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
 return match?match[1].padStart(2,'0')+':'+match[2]:undefined;
}
export const clockTime=(value?:string|null)=>normalizeClock(value)??'00:00';
export const hasDefaultReminder=(category:string)=>category==='Sınav'||category==='Toplantı';
export function eventReminderAt(date:string|null|undefined,time:string|null|undefined,minutes:number){
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!reminderOptions.some(option=>option.minutes===minutes))return undefined;
 const event=Date.parse(date+'T'+clockTime(time)+':00+03:00');
 return Number.isFinite(event)?event-minutes*60000:undefined;
}
export function defaultReminderAt(date:string|null|undefined,time?:string|null){
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
 const clock=clockTime(time);
 const event=Date.parse(date+'T'+clock+':00+03:00');
 if(!Number.isFinite(event))return;
 return clock==='00:00'?Date.parse(offset(date,-1)+'T07:00:00+03:00'):event-86400000;
}
export const reminderDayLabel=(stamp:number)=>new Date(stamp+10800000).toISOString().slice(0,16);
