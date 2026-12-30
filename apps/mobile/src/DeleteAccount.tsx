import React,{useEffect,useState} from 'react';
import {Platform} from 'react-native';
import {supabase} from './supabase';
import {Btn,Box,State,T} from './Design';
import {deleteLocalAccount} from './Archive';
import {clearReminders} from './reminders';
import * as SecureStore from 'expo-secure-store';

export function DeleteAccount({owner}:{owner:string}){
 const [confirm,ask]=useState(false),[busy,setBusy]=useState(false),[error,fail]=useState(''),[deleted,setDeleted]=useState(false),[localFailed,setLocalFailed]=useState(false);
 async function remove(){
  if(busy||deleted)return;
  setBusy(true);fail('');
  try{
   const result=await supabase.functions.invoke('delete-account',{body:{confirm:'DELETE_MY_ACCOUNT'}});
   if(result.error||result.data?.deleted!==true)throw Error('Hesap silinemedi. Tekrar deneyin veya destekle iletişime geçin.');
   setDeleted(true);
   let failed=false;
   try{await deleteLocalAccount(owner)}catch{failed=true}
   try{await clearReminders(true)}catch{failed=true}
   if(Platform.OS!=='web')for(const key of ['planimo.weather.place','planimo.push.token','planimo.ai.consent']){
    try{await SecureStore.deleteItemAsync(key)}catch{failed=true}
   }
   setLocalFailed(failed);
  }catch(e){fail(e instanceof Error?e.message:'Silme tamamlanamadı. Lütfen tekrar deneyin.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{if(!deleted||busy)return;const timer=setTimeout(()=>void supabase.auth.signOut({scope:'local'}),2000);return ()=>clearTimeout(timer)},[deleted,busy]);
 if(deleted)return <>
  <State text="Hesabınız başarıyla silindi."/>
  {localFailed&&<T kind="small">Bu cihazdaki bazı dosyalar temizlenemedi. Kalan yerel verileri temizlemek için uygulamayı kaldırabilirsiniz.</T>}
  <T kind="small">Başlangıca yönlendiriliyorsunuz…</T>
 </>;
 return <>
  <T kind="section">Hesabımı sil</T>
  <Box>
   <T bold>Hesabınızı silmek istediğinize emin misiniz?</T>
   <T>Bu işlem geri alınamaz. Hesabınız ve ilişkili kişisel verileriniz kalıcı olarak silinecektir.</T>
   <T kind="small">Ailede başka aktif ebeveyn varsa ortak çocuk ve takvim kayıtları ailede kalır. Son ebeveynseniz aile kayıtları da silinir. Diğer cihazlarda saklanan yerel dosyalar uzaktan silinemez.</T>
  </Box>
  {!confirm?<Btn label="Hesabımı Sil" disabled={busy} on={()=>ask(true)}/>:<>
   <T bold>Silme işlemini onaylıyor musunuz?</T>
   <Btn primary label="Evet, Hesabımı Sil" disabled={busy} on={()=>void remove()}/>
   <Btn label="Vazgeç" disabled={busy} on={()=>ask(false)}/>
  </>}
  {busy&&<State busy text="Hesabınız siliniyor..."/>}
  {!!error&&<State error text={error}/>}
 </>;
}
