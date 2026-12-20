import {Alert} from 'react-native';
import * as SecureStore from 'expo-secure-store';
const key='planimo.ai.consent';
let asking:Promise<void>|undefined;
export async function ensureAiConsent(){
 if(await SecureStore.getItemAsync(key)==='google-text-v1')return;
 if(asking)return asking;
 asking=new Promise<void>((resolve,reject)=>{
  Alert.alert('Belge analizi için izin','Duyuru ve rehber metinleri analiz için Google Gemini’ye gönderilir. Yarışma araştırmasında yarışma adı, sezon ve etkinlik bilgileri Google aramasında kullanılır. Öğrenci adları ve bazı iletişim bilgileri maskelenir, ancak tüm kişisel bilgilerin gizlendiği garanti edilmez. Hassas bilgi ekleme. İznini Ayarlar → Gizlilik bölümünden geri alabilirsin.',[
    {text:'Vazgeç',style:'cancel',onPress:()=>reject(Error('AI_CONSENT_REQUIRED'))},
    {text:'İzin ver',onPress:()=>{void SecureStore.setItemAsync(key,'google-text-v1').then(resolve,reject)}},
  ],{cancelable:false});
 }).finally(()=>{asking=undefined});
 return asking;
}
export async function revokeAiConsent(){await SecureStore.deleteItemAsync(key)}
