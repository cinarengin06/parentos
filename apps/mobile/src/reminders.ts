import {clearWidget} from './widget';
import {categories,disablePush,notificationAction,ensureChannel,notificationChannel} from './push';
import * as N from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import {clockTime,eventReminderAt,reminderOptions,hasDefaultReminder,defaultReminderAt} from '../../../packages/contracts/notifications';
import {isTask} from '../../../packages/contracts/tasks';
import {pushRegistered} from './push';
import type { Row } from '../../../packages/contracts/semantic';
const prefix='parentos-plan-';
const snoozePrefix='planimo-snooze-';
const oldAutomaticPrefixes=['parentos-brief-','parentos-upcoming-'];
const defaultPrefix='plano-event-default-';
const meetingPrefix='plano-meeting-notes-';
const automatic=(id:string)=>oldAutomaticPrefixes.some(value=>id.startsWith(value));
export async function scheduled(){
 const notifications=await N.getAllScheduledNotificationsAsync();
 return notifications.map(n=>n.identifier).filter(id=>id.startsWith(prefix)).map(id=>id.slice(prefix.length));
}
export async function cancelReminder(id:string){
 await N.cancelScheduledNotificationAsync(prefix+id);
}
export async function clearManualReminders(){
 const all=await N.getAllScheduledNotificationsAsync();
 await Promise.all(all.filter(n=>n.identifier.startsWith(prefix)||n.identifier.startsWith(snoozePrefix)).map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
}
export async function clearReminders(localOnly=false){
 await clearWidget();
 try{
   if(localOnly)await SecureStore.deleteItemAsync('planimo.push.token');
   else await disablePush();
 }finally{
   const all=await N.getAllScheduledNotificationsAsync();
   await Promise.all(all.filter(n=>automatic(n.identifier)||n.identifier.startsWith(defaultPrefix)||n.identifier.startsWith(meetingPrefix)||n.identifier.startsWith(prefix)||n.identifier.startsWith(snoozePrefix)).map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
   await SecureStore.deleteItemAsync('parentos.brief');
 }
}
export async function scheduleReminder(id:string,time:number,details?:{title:string;category?:string;date?:string|null;time?:string;amount?:string;leadMinutes?:number},request=true){
 await ensureChannel();
 const permission=await (request?N.requestPermissionsAsync():N.getPermissionsAsync());
 if(!permission.granted)return false;
 if(time<=Date.now())return false;
 await N.scheduleNotificationAsync({identifier:prefix+id,content:{title:'planO · '+(details?.category||'Hatırlatma'),body:details?[details.title,details.date?.split('-').reverse().join('.'),details.time,details.amount].filter(Boolean).join(' · '):'Aile planındaki yaklaşan işi kontrol et.',sound:'default',priority:N.AndroidNotificationPriority.HIGH,categoryIdentifier:isTask(details?.category||'')?'PLANIMO_ITEM':'PLANO_EVENT',data:{item:id,remindAt:time,...(details?.leadMinutes?{leadMinutes:details.leadMinutes}:{}),...(details?.date?{day:details.date}:{})}},
  trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(time),channelId:notificationChannel}});
 return true;
}

N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
export async function reconcileReminders(rows:Row[]){
 // Remove all automatic today/tomorrow notifications installed by older builds.
 // Keep user-created alarms and meeting-note reminders.
 const pending=await N.getAllScheduledNotificationsAsync();
 const active=new Map(rows.filter(r=>r.status==='confirmed').map(r=>[r.id,r]));
 for(const n of pending){
   const manual=n.identifier.startsWith(prefix), snooze=n.identifier.startsWith(snoozePrefix);
   if(automatic(n.identifier)){await N.cancelScheduledNotificationAsync(n.identifier);continue;}
   if(!manual&&!snooze)continue;
   const row=active.get(n.identifier.slice((manual?prefix:snoozePrefix).length));
   if(!row){await N.cancelScheduledNotificationAsync(n.identifier);continue;}
   const data=n.content.data;
   if(!manual||typeof data?.leadMinutes!=='number'){
     if(data?.day&&data.day!==row.due_date)await N.cancelScheduledNotificationAsync(n.identifier);
     continue;
   }
   const lead=data.leadMinutes;
   const stamp=eventReminderAt(row.due_date,row.details?.time,lead);
   if(!reminderOptions.some(o=>o.minutes===lead)||stamp===undefined||stamp<=Date.now()||(hasDefaultReminder(row.category)&&lead===1440)){
     await N.cancelScheduledNotificationAsync(n.identifier);continue;
   }
   if(data.remindAt!==stamp){
     await N.cancelScheduledNotificationAsync(n.identifier);
     await scheduleReminder(row.id,stamp,{title:row.sanitized_text,category:row.category,date:row.due_date,time:clockTime(row.details?.time),amount:row.details?.amount,leadMinutes:lead},false);
   }
 }
 await SecureStore.deleteItemAsync('parentos.brief');
 if((await N.getPermissionsAsync()).granted){await categories();await ensureChannel();}
}

type SchoolEvents=Record<string,{events:{from:string;kind:string;title:string}[]}>;
export async function syncDefaultReminders(rows:Row[],schools:SchoolEvents,current:()=>boolean){
 const all=await N.getAllScheduledNotificationsAsync();
 const old=all.filter(n=>n.identifier.startsWith(defaultPrefix));
 const wanted=new Map<string,{day:string;stamp:number;title:string;kind:string;item?:string;clock:string}>();
 const canSchedule=!pushRegistered()&&(await N.getPermissionsAsync()).granted;
 if(canSchedule){
   const eligible=rows.filter(r=>r.status==='confirmed'&&hasDefaultReminder(r.category)&&!!r.due_date);
   for(const r of eligible){
     const stamp=defaultReminderAt(r.due_date,r.details?.time);
     if(stamp!==undefined&&stamp>Date.now())wanted.set(defaultPrefix+r.id,{day:r.due_date!,stamp,title:r.sanitized_text,kind:r.category,item:r.id,clock:clockTime(r.details?.time)});
   }
   for(const [child,school] of Object.entries(schools))for(const e of school.events){
     if(!hasDefaultReminder(e.kind)||eligible.some(r=>(!r.child_id||r.child_id===child)&&r.due_date===e.from&&r.category===e.kind&&r.sanitized_text.trim().toLocaleLowerCase('tr')===e.title.trim().toLocaleLowerCase('tr')))continue;
     const stamp=defaultReminderAt(e.from);
     if(stamp!==undefined&&stamp>Date.now())wanted.set(defaultPrefix+child+'-'+e.from+'-'+encodeURIComponent(e.title),{day:e.from,stamp,title:e.title,kind:e.kind,clock:'00:00'});
   }
 }
 const limited=new Map([...wanted].sort((a,b)=>a[1].stamp-b[1].stamp).slice(0,Math.max(0,60-all.length+old.length)));
 if(!current())return;
 for(const n of old){
   const value=limited.get(n.identifier);
   if(!value||n.content.data?.remindAt!==value.stamp)await N.cancelScheduledNotificationAsync(n.identifier);
   else limited.delete(n.identifier);
 }
 if(!limited.size)return;
 await ensureChannel();
 for(const [identifier,value] of limited){
   if(!current()||value.stamp<=Date.now())return;
   await N.scheduleNotificationAsync({identifier,content:{
     title:'planO · '+(value.kind==='Sınav'?'Yarın sınav var':'Yarın toplantı var'),
     body:value.title+(value.clock==='00:00'?'':' · '+value.clock),
     sound:'default',priority:N.AndroidNotificationPriority.HIGH,
     data:{day:value.day,remindAt:value.stamp,...(value.item?{item:value.item}:{})}
   },trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(value.stamp),channelId:notificationChannel}});
 }
}

export function watchCalendar(open:(day:string,item?:string)=>void,openNotes?:()=>void){
 const handle=(response:N.NotificationResponse)=>{
   if(response.notification.request.content.data?.screen==='growth' && openNotes){openNotes();void N.clearLastNotificationResponseAsync();return;}
   void notificationAction(response).catch(()=>{});
   const d=response.notification.request.content.data?.day;
   if(typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)){open(d,typeof response.notification.request.content.data?.item==='string'?response.notification.request.content.data.item:undefined);void N.clearLastNotificationResponseAsync();}
 };
 const sub=N.addNotificationResponseReceivedListener(handle);
 void N.getLastNotificationResponseAsync().then(r=>{if(r)handle(r)}).catch(()=>{});
 return ()=>sub.remove();
}

export async function syncMeetingNotes(alerts:{day:string;time:number}[],current:()=>boolean){
 const all=await N.getAllScheduledNotificationsAsync();
 const old=all.filter(n=>n.identifier.startsWith(meetingPrefix));
 const wanted=alerts.slice(0,Math.max(0,60-all.length+old.length));
 const ids=new Set(wanted.map(a=>meetingPrefix+a.day));
 if(!current())return;
 await Promise.all(old.filter(n=>!ids.has(n.identifier)).map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
 if(!wanted.length || !(await N.getPermissionsAsync()).granted)return;
 await ensureChannel();
 for(const {day,time} of wanted){
   const identifier=meetingPrefix+day;
   if(!current())return;
   if(time<=Date.now()||old.some(n=>n.identifier===identifier))continue;
   await N.scheduleNotificationAsync({
     identifier,
     content:{
       title:'planO · Bugün veli toplantısı var',
       body:'Gelişim bölümünde notların var. Toplantıya giderken yanına almayı unutma.',
       sound:'default',priority:N.AndroidNotificationPriority.HIGH,data:{day,screen:'growth'}
     },
     trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(time),channelId:notificationChannel}
   });
 }
}
