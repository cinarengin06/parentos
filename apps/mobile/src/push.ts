import {isTask} from '../../../packages/contracts/tasks';
import * as N from 'expo-notifications';
import Constants from 'expo-constants';
import {AppState,Platform} from 'react-native';
import {supabase} from './supabase';
import * as SecureStore from 'expo-secure-store';
const tokenKey='planimo.push.token';
export const notificationChannel='plan-o-alerts-v3';
export async function ensureChannel(){
 if(Platform.OS==='android'){
  // Older scheduled server notifications still use this channel.
  await N.setNotificationChannelAsync('family',{name:'Aile planı (eski)',importance:N.AndroidImportance.HIGH,sound:'default'});
  await N.setNotificationChannelAsync(notificationChannel,{
   name:'Aile planı bildirimleri',importance:N.AndroidImportance.HIGH,sound:'default',vibrationPattern:[0,180,100,180],
  });
 }
}
async function registerCurrentToken(){
 const projectId=Constants.easConfig?.projectId||Constants.expoConfig?.extra?.eas?.projectId||process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
 if(!projectId)throw Error('Push için Expo proje kimliği henüz tanımlanmamış.');
 const old=await SecureStore.getItemAsync(tokenKey);
 const token=(await N.getExpoPushTokenAsync({projectId})).data;
 const {error}=await supabase.rpc('register_push',{p_token:token});
 if(error)throw Error('Bildirim kaydı tamamlanamadı.');
 if(old&&old!==token){
  const removed=await supabase.from('push_devices').delete().eq('token',old);
  if(removed.error)throw removed.error;
 }
 await SecureStore.setItemAsync(tokenKey,token);
}
export function watchPushRegistration(onRegistered?:()=>void){
 if(Platform.OS==='web'||Constants.expoConfig?.extra?.remotePushEnabled!==true)return ()=>{};
 let live=true,working=false;
 async function refresh(){
  if(!live||working)return;
  working=true;
  try{
   const old=await SecureStore.getItemAsync(tokenKey);
   const permission=await N.getPermissionsAsync();
   if(!permission.granted){if(old)await disablePush();return}
   await ensureChannel();
   await registerCurrentToken();
   if(live)onRegistered?.();
  }catch{}finally{working=false}
 }
 void refresh();
 const state=AppState.addEventListener('change',value=>{if(value==='active')void refresh()});
 const token=N.addPushTokenListener(()=>void refresh());
 return ()=>{live=false;state.remove();token.remove()};
}
export async function enablePush(){
 if(Platform.OS==='web'||Constants.expoConfig?.extra?.remotePushEnabled!==true)return false;
 await ensureChannel();
 if(!(await N.requestPermissionsAsync()).granted)throw Error('Bildirim izni gerekiyor.');
 await registerCurrentToken();
 return true;
}
export async function disablePush(){
 if(Platform.OS==='web')return;
 const token=await SecureStore.getItemAsync(tokenKey);
 if(token){const {error}=await supabase.from('push_devices').delete().eq('token',token);if(error)throw error;}
 await SecureStore.deleteItemAsync(tokenKey);
}
export function pushRegistered(){return Constants.expoConfig?.extra?.remotePushEnabled===true&&Platform.OS!=='web'&&!!SecureStore.getItem(tokenKey)}
export async function categories(){
 const snooze={identifier:'SNOOZE',buttonTitle:'1 saat ertele',options:{opensAppToForeground:true}};
 await N.setNotificationCategoryAsync('PLANO_EVENT',[snooze]);
 await N.setNotificationCategoryAsync('PLANIMO_ITEM',[
  {identifier:'DONE',buttonTitle:'Tamamla',options:{opensAppToForeground:true}},
  snooze,
 ]);
}
export async function notificationAction(response:N.NotificationResponse){
 const {data}=response.notification.request.content;
 if(typeof data.item!=='string')return;
 const {data:session}=await supabase.auth.getSession();
 if(!session.session)throw Error('İşlem için giriş yap.');
 const {data:row,error}=await supabase.from('inbox_items').select('id,status,due_date,sanitized_text,category').eq('id',data.item).single();
 if(error||!row||row.status!=='confirmed')return;
 if(response.actionIdentifier==='DONE'){
   if(!isTask(row.category))return;
   const result=await supabase.rpc('set_plan_state',{p_item:row.id,p_state:'completed'});if(result.error)throw result.error;
   await N.cancelScheduledNotificationAsync('planimo-snooze-'+row.id);
 }else if(response.actionIdentifier==='SNOOZE'){
   let at=new Date(Date.now()+3600000);
   const tr=new Date(at.getTime()+10800000);
   if(tr.getUTCHours()>=21){tr.setUTCDate(tr.getUTCDate()+1);tr.setUTCHours(8,0,0,0);at=new Date(tr.getTime()-10800000);}
   else if(tr.getUTCHours()<8){tr.setUTCHours(8,0,0,0);at=new Date(tr.getTime()-10800000);}
   await N.cancelScheduledNotificationAsync('planimo-snooze-'+row.id);
   await N.scheduleNotificationAsync({identifier:'planimo-snooze-'+row.id,
     content:{title:'planO · Hatırlatma',body:row.sanitized_text,categoryIdentifier:isTask(row.category)?'PLANIMO_ITEM':'PLANO_EVENT',sound:'default',data:{item:row.id,day:row.due_date}},
     trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:at,channelId:notificationChannel}});
 }
}
