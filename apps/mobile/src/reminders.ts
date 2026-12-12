import * as N from 'expo-notifications';
import {Platform} from 'react-native';
const prefix='parentos-plan-';
export async function scheduled(){
 const notifications=await N.getAllScheduledNotificationsAsync();
 return notifications.map(n=>n.identifier).filter(id=>id.startsWith(prefix)).map(id=>id.slice(prefix.length));
}
export async function cancelReminder(id:string){
 await N.cancelScheduledNotificationAsync(prefix+id);
}
export async function clearReminders(){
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
