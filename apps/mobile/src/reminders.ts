import {clearWidget} from './widget';
import {categories,disablePush,pushRegistered,notificationAction,ensureChannel,notificationChannel} from './push';
import * as N from 'expo-notifications';
import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { briefs } from '../../../packages/contracts/brief';
import type { Row } from '../../../packages/contracts/semantic';
const briefPrefix='parentos-brief-';
export function briefEnabled(){return SecureStore.getItem('parentos.brief')==='yes'}
export async function syncBrief(rows:Row[], enable=briefEnabled()){
 if(enable && !briefEnabled()){
   await ensureChannel();
   if(!(await N.requestPermissionsAsync()).granted)return false;
 }
 const all=await N.getAllScheduledNotificationsAsync();
 const old=all.filter(n=>n.identifier.startsWith(briefPrefix));
 await Promise.all(old.map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
 if(enable)for(const b of briefs(rows,Date.now()).slice(0,Math.max(0,60-all.length+old.length))){
   await N.scheduleNotificationAsync({identifier:briefPrefix+b.day,content:{title:'PlanO · Günaydın',
     body:[b.due && 'Bugün '+b.due+' iş var.',b.next && 'Yarın için '+b.next+' hazırlığı kontrol et.'].filter(Boolean).join(' '),sound:'default',priority:N.AndroidNotificationPriority.HIGH},
     trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(b.time),channelId:notificationChannel}});
 }
 SecureStore.setItem('parentos.brief',enable?'yes':'no');
 return true;
}
const prefix='parentos-plan-';
export async function scheduled(){
 const notifications=await N.getAllScheduledNotificationsAsync();
 return notifications.map(n=>n.identifier).filter(id=>id.startsWith(prefix)).map(id=>id.slice(prefix.length));
}
export async function cancelReminder(id:string){
 await N.cancelScheduledNotificationAsync(prefix+id);
}
export async function clearReminders(localOnly=false){
 await clearWidget();
 if(localOnly)await SecureStore.deleteItemAsync('planimo.push.token');
 else await disablePush();
 await syncBrief([],false);
 const all=await N.getAllScheduledNotificationsAsync();
 await Promise.all(all.filter(n=>n.identifier.startsWith(upcomingPrefix)).map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
 await Promise.all((await scheduled()).map(cancelReminder));
}
export async function scheduleReminder(id:string,time:number,details?:{title:string;category?:string;date?:string|null;time?:string;amount?:string}){
 await ensureChannel();
 const permission=await N.requestPermissionsAsync();
 if(!permission.granted)return false;
 if(time<=Date.now())return false;
 await N.scheduleNotificationAsync({identifier:prefix+id,content:{title:'PlanO · '+(details?.category||'Hatırlatma'),body:details?[details.title,details.date?.split('-').reverse().join('.'),details.time,details.amount].filter(Boolean).join(' · '):'Aile planındaki yaklaşan işi kontrol et.',sound:'default',priority:N.AndroidNotificationPriority.HIGH,data:{item:id,...(details?.date?{day:details.date}:{})}},
  trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(time),channelId:notificationChannel}});
 return true;
}

const upcomingPrefix='parentos-upcoming-';
N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
export async function syncUpcoming(rows:Row[],request=false){
 await categories();
 const pending=await N.getAllScheduledNotificationsAsync();
 await Promise.all(pending.filter(n=>n.identifier.startsWith('planimo-snooze-')&&!rows.some(r=>r.id===n.content.data?.item&&r.status==='confirmed')).map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
 const permission=request?await N.requestPermissionsAsync():await N.getPermissionsAsync();
 if(!permission.granted)return false;
 await ensureChannel();
 const all=await N.getAllScheduledNotificationsAsync();
 const old=all.filter(n=>n.identifier.startsWith(upcomingPrefix));
 await Promise.all(old.map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
 if(pushRegistered())return true;
 const now=Date.now(),today=new Date(now+10800000).toISOString().slice(0,10);
 const tomorrow=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const candidates=rows.filter(r=>r.status==='confirmed'&&r.due_date);
 let remaining=Math.max(0,60-all.length+old.length);
 const slots=[today+'T07:00',today+'T20:00',tomorrow+'T07:00',tomorrow+'T20:00'];
 for(const slot of slots){
   const stamp=Date.parse(slot+':00+03:00');
   if(stamp<=now||remaining<=0)continue;
   const day=slot.slice(0,10);
   const evening=slot.endsWith('20:00');
   const nextDay=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
   for(const r of candidates){
     if(remaining<=0)break;
     const ongoing=r.due_date!<=day&&(r.end_date||r.due_date!)>=day;
     const next=evening&&r.due_date===nextDay;
     const followup=evening&&ongoing&&['Ödeme','Ödev','Proje','İzin ve onay'].includes(r.category);
     if(!next&&!followup&&(evening||!ongoing))continue;
     await N.scheduleNotificationAsync({
       identifier:upcomingPrefix+r.id+'-'+slot,
       content:{
         title:'PlanO · '+(next?'Yarın':'Bugün'),
         body:[r.sanitized_text,r.category,r.details?.time,r.details?.amount].filter(Boolean).join(' · '),
         sound:'default',
         priority:N.AndroidNotificationPriority.HIGH,
         data:{day:r.due_date,item:r.id}
       },
       trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(stamp),channelId:notificationChannel}
     });
     remaining--;
   }
 }
 return true;
}
export function watchCalendar(open:(day:string,item?:string)=>void){
 const handle=(response:N.NotificationResponse)=>{
   void notificationAction(response).catch(()=>{});
   const d=response.notification.request.content.data?.day;
   if(typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)){open(d,typeof response.notification.request.content.data?.item==='string'?response.notification.request.content.data.item:undefined);void N.clearLastNotificationResponseAsync();}
 };
 const sub=N.addNotificationResponseReceivedListener(handle);
 void N.getLastNotificationResponseAsync().then(r=>{if(r)handle(r)}).catch(()=>{});
 return ()=>sub.remove();
}
