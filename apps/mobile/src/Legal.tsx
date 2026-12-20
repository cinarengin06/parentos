import React,{useState} from 'react';
import {Linking} from 'react-native';
import {Btn,Box,State,T} from './Design';
import {revokeAiConsent} from './aiConsent';
import policy from './privacy-policy.json';
const email='lunaacademy2026@gmail.com';
const base=(process.env.EXPO_PUBLIC_LEGAL_URL||'https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info').replace(/\/$/,'');
export function Legal({support=false}:{support?:boolean}){
 const [message,setMessage]=useState('');
 async function open(url:string){
  try{await Linking.openURL(url)}catch{setMessage('Bağlantı açılamadı. '+email+' adresinden bize ulaşabilirsin.')}
 }
 if(support)return <>
  <T kind="section">Destek</T>
  <T>Yayıncı ve veri sorumlusu · Murat Engin</T>
  <T>{email}</T>
  <Btn label="Destek e-postası yaz" icon="mail-outline" on={()=>void open('mailto:'+email+'?subject=Planimo%20destek')}/>
  <T kind="small">Mesajına sorunun hangi adımda olduğunu ve telefon modelini ekleyebilirsin. Şifre, doğrulama kodu veya çocuklara ait hassas belge gönderme.</T>
  {base&&<Btn label="Destek sayfası" icon="open-outline" on={()=>void open(base+'/support/')}/>}
  <T kind="section">Uygulamaya erişemiyorsan</T>
  <T kind="small">Hesabında kullandığın e-posta adresinden hesap silme talebi gönderebilirsin. Hesap sahipliğini doğrulamamız gerekebilir.</T>
  <Btn label="Silme talebi e-postası" on={()=>void open('mailto:'+email+'?subject=Planimo%20hesap%20silme%20talebi')}/>
  {!!message&&<State text={message}/>}
 </>;
 return <>
   {policy.map((part,i)=><T key={i} kind={part.heading?'section':'small'}>{part.text}</T>)}
   <Box>
    <T bold>Belge analizi izni</T>
    <T kind="small">İznini geri aldığında bir sonraki analizden önce tekrar sorulur.</T>
    <Btn label="Analiz iznimi geri al" on={()=>void revokeAiConsent().then(()=>setMessage('Belge analizi izni geri alındı.')).catch(()=>setMessage('İzin tercihi güncellenemedi.'))}/>
   </Box>
   {base&&<Btn label="Web gizlilik politikası" icon="open-outline" on={()=>void open(base+'/privacy/')}/>}
   <Btn label="Gizlilik talebi gönder" icon="mail-outline" on={()=>void open('mailto:'+email+'?subject=Planimo%20gizlilik%20talebi')}/>
   {!!message&&<State text={message}/>}
 </>;
}
