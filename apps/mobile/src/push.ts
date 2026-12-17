import * as N from 'expo-notifications';
import Constants from 'expo-constants';
import {Platform} from 'react-native';
import {supabase} from './supabase';
import * as SecureStore from 'expo-secure-store';
const tokenKey='planimo.push.token';
export async function enablePush(){
 if(Platform.OS==='web'||Constants.expoConfig?.extra?.remotePushEnabled!==true)return false;
 if(Platform.OS==='android')await N.setNotificationChannelAsync('family',{name:'Aile planı',importance:N.AndroidImportance.DEFAULT,sound:'default'});
 if(!(await N.requestPermissionsAsync()).granted)throw Error('Bildirim izni gerekiyor.');
 const projectId=Constants.easConfig?.projectId||Constants.expoConfig?.extra?.eas?.projectId||process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
 if(!projectId)throw Error('Push için Expo proje kimliği henüz tanımlanmamış.');
 const token=(await N.getExpoPushTokenAsync({projectId})).data;
 const {error}=await supabase.rpc('register_push',{p_token:token});
 if(error)throw Error('Bildirim kaydı tamamlanamadı.');
 await SecureStore.setItemAsync(tokenKey,token);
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
 await N.setNotificationCategoryAsync('PLANIMO_ITEM',[
  {identifier:'DONE',buttonTitle:'Tamamla',options:{opensAppToForeground:true}},
  {identifier:'SNOOZE',buttonTitle:'1 saat ertele',options:{opensAppToForeground:true}},
 ]);
}
export async function notificationAction(response:N.NotificationResponse){
 const {data}=response.notification.request.content;
 if(typeof data.item!=='string')return;
 const {data:session}=await supabase.auth.getSession();
 if(!session.session)throw Error('İşlem için giriş yap.');
 const {data:row,error}=await supabase.from('inbox_items').select('id,status,due_date,sanitized_text').eq('id',data.item).single();
 if(error||!row||row.status!=='confirmed')return;
 if(response.actionIdentifier==='DONE'){
   const result=await supabase.rpc('set_plan_state',{p_item:row.id,p_state:'completed'});if(result.error)throw result.error;
   await N.cancelScheduledNotificationAsync('planimo-snooze-'+row.id);
 }else if(response.actionIdentifier==='SNOOZE'){
   let at=new Date(Date.now()+3600000);
   const tr=new Date(at.getTime()+10800000);
   if(tr.getUTCHours()>=21){tr.setUTCDate(tr.getUTCDate()+1);tr.setUTCHours(8,0,0,0);at=new Date(tr.getTime()-10800000);}
   else if(tr.getUTCHours()<8){tr.setUTCHours(8,0,0,0);at=new Date(tr.getTime()-10800000);}
   await N.cancelScheduledNotificationAsync('planimo-snooze-'+row.id);
   await N.scheduleNotificationAsync({identifier:'planimo-snooze-'+row.id,
     content:{title:'Planimo · Hatırlatma',body:row.sanitized_text,categoryIdentifier:'PLANIMO_ITEM',sound:'default',data:{item:row.id,day:row.due_date}},
     trigger:{type:N.SchedulableTriggerInputTypes.DATE,date:at,channelId:'family'}});
 }
}
