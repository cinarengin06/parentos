import React,{useEffect,useState} from 'react';
import {Alert,Platform} from 'react-native';
import {supabase} from './supabase';
import {Btn,Box,Field,State,T} from './Design';
import {deleteLocalAccount} from './Archive';
import {clearReminders} from './reminders';
import * as SecureStore from 'expo-secure-store';

export function DeleteAccount({owner}:{owner:string}){
 const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[error,fail]=useState(''),[wait,setWait]=useState(0);
 useEffect(()=>{void supabase.auth.getUser().then(({data})=>setEmail(data.user?.email||''))},[]);
 useEffect(()=>{if(!wait)return;const t=setTimeout(()=>setWait(n=>n-1),1000);return ()=>clearTimeout(t)},[wait]);
 async function send(){
  if(busy||wait||!email)return;setBusy(true);fail('');
  try{
   const {error}=await supabase.auth.signInWithOtp({email,options:{shouldCreateUser:false}});
   if(error)throw error;
   setSent(true);setWait(60);
  }catch{fail('Kod gönderilemedi. Biraz sonra tekrar dene.')}
  finally{setBusy(false)}
 }
 async function remove(){
  if(busy)return;setBusy(true);fail('');
  try{
   const check=await supabase.auth.verifyOtp({email,token:code,type:'email'});
   if(check.error||!check.data.session)throw Error('Kod doğrulanamadı. Son gelen kodu kullan.');
   const result=await supabase.functions.invoke('delete-account',{body:{confirm:'DELETE_MY_ACCOUNT'}});
   if(result.error||result.data?.deleted!==true)throw Error('Hesap silinemedi. Tekrar dene veya destek ile iletişime geç.');
   // No network-dependent work is required after the server has deleted the account.
   let localFailed=false;
   try{await deleteLocalAccount(owner)}catch{localFailed=true}
   try{await clearReminders(true)}catch{localFailed=true}
   if(Platform.OS!=='web'){
    for(const key of ['planimo.weather.place','planimo.push.token','planimo.ai.consent']){
     try{await SecureStore.deleteItemAsync(key)}catch{localFailed=true}
    }
   }
   if(localFailed)Alert.alert('Hesabın silindi','Bu cihazdaki bazı kayıtlar temizlenemedi. Planimo’yu kaldırarak cihazdaki kalan yerel verileri de temizleyebilirsin.');
   await supabase.auth.signOut({scope:'local'});
  }catch(e){fail(e instanceof Error?e.message:'Silme tamamlanamadı.')}
  finally{setBusy(false)}
 }
 return <>
  <T kind="section">Hesabımı sil</T>
  <T>Bu işlem geri alınamaz. Hesabın, kişisel gözlemlerin, davetlerin ve bildirim kaydın silinir.</T>
  <Box><T bold>Aile kayıtlarına ne olur?</T>
   <T kind="small">Başka aktif ebeveyn varsa ortak takvim ve öğrenci kayıtları ailede kalır. Tek yöneticiysen yönetim kalan ebeveyne geçer. Son ebeveynsen ailenin takvimi, öğrencileri ve yarışma takipleri de silinir.</T>
  </Box>
  <T kind="small">Bu cihazdaki belge arşivin ve okul programın da temizlenir. Diğer cihazlarda tutulan yerel dosyalar bu işlemle uzaktan silinmez.</T>
  <T kind="small">Silme işlemini doğrulamak için {email||'hesabındaki e-posta adresine'} kod gönder.</T>
  <Btn label={wait?wait+' sn sonra tekrar gönder':sent?'Kodu tekrar gönder':'Doğrulama kodu gönder'} disabled={busy||wait>0||!email} on={()=>void send()}/>
  {sent&&<>
   <Field label="E-posta doğrulama kodu" value={code} onChangeText={s=>setCode(s.replace(/\D/g,''))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={10} editable={!busy}/>
   <Btn primary label="Kodla doğrula ve hesabımı kalıcı sil" disabled={busy||code.length<6} on={()=>Alert.alert('Hesabın kalıcı silinsin mi?','Bu işlem geri alınamaz.',[
    {text:'Vazgeç',style:'cancel'},{text:'Hesabımı sil',style:'destructive',onPress:()=>void remove()},
   ])}/>
  </>}
  {busy&&<State busy text="İşleniyor…"/>}
  {!!error&&<State error text={error}/>}
 </>;
}
