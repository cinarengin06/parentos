import * as N from 'expo-notifications';
import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { briefs } from '../../../packages/contracts/brief';
import type { Row } from '../../../packages/contracts/semantic';
const briefPrefix='parentos-brief-';
export function briefEnabled(){return SecureStore.getItem('parentos.brief')==='yes'}
export async function syncBrief(rows:Row[], enable=briefEnabled()){
 if(enable && !briefEnabled()){
   if(Platform.OS==='android')await N.setNotificationChannelAsync('family',{name:'Aile planı',importance:N.AndroidImportance.DEFAULT});
   if(!(await N.requestPermissionsAsync()).granted)return false;
 }
 const all=await N.getAllScheduledNotificationsAsync();
 const old=all.filter(n=>n.identifier.startsWith(briefPrefix));
 await Promise.all(old.map(n=>N.cancelScheduledNotificationAsync(n.identifier)));
 if(enable)for(const b of briefs(rows,Date.now()).slice(0,Math.max(0,60-all.length+old.length))){
   await N.scheduleNotificationAsync({identifier:briefPrefix+b.day,content:{title:'ParentOS · Günaydın',
     body:[b.due && 'Bugün '+b.due+' iş var.',b.next && 'Yarın için '+b.next+' hazırlığı kontrol et.'].filter(Boolean).join(' ')},
     trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(b.time),channelId:'family'}});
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
export async function clearReminders(){
 await syncBrief([],false);
 await Promise.all((await scheduled()).map(cancelReminder));
}
export async function scheduleReminder(id:string,time:number){
 if(Platform.OS==='android')await N.setNotificationChannelAsync('family',{name:'Aile planı',importance:N.AndroidImportance.DEFAULT});
 const permission=await N.requestPermissionsAsync();
 if(!permission.granted)return false;
 if(time<=Date.now())return false;
 await N.scheduleNotificationAsync({identifier:prefix+id,content:{title:'ParentOS',body:'Aile planındaki yaklaşan işi kontrol et.'},
  trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:new Date(time),channelId:'family'}});
 return true;
}
