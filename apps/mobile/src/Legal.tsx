import React,{useState} from 'react';
import {Linking,Modal,ScrollView} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Btn,Box,State,T,useColors} from './Design';
import {revokeAiConsent} from './aiConsent';
import policy from './privacy-policy.json';
const email='lunaacademy2026@gmail.com';
const base=(process.env.EXPO_PUBLIC_LEGAL_URL||'https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/public-info').replace(/\/$/,'');
const terms=[
  "PlanO · Luna Academy · Murat Engin",
  "PlanO, ailelerin okul duyurularını, eğitim süreçlerini, görevlerini, etkinliklerini ve hatırlatmalarını düzenlemesine yardımcı olur. Hesap oluşturma ve aile yönetimi yetişkinler veya yasal olarak yetkili kişiler tarafından gerçekleştirilmelidir. Çocukların aile hesabına katılımı yasal temsilcilerinin bilgisi ve yetkisi dahilinde olmalıdır.",
  "Yalnızca saklamaya ve paylaşmaya yetkili olduğunuz bilgileri ekleyin. İçeriklerinizin hakları sizde veya hak sahibinde kalır. Hizmetin sunulması için gerekli ölçüde içeriklerinizin saklanmasına ve işlenmesine izin verirsiniz. Aile üyeleri kendilerine tanınan yetkiler kapsamında ortak kayıtlara erişebilir.",
  "Otomatik analizler ve hatırlatmalar yardımcı niteliktedir. Tarihleri, görevleri ve analiz sonuçlarını kontrol edin. Bildirimlerin iletilmesi cihaz ayarları, bağlantı ve hizmet sağlayıcıların kullanılabilirliğine bağlı olabilir.",
  "Hukuka aykırı, zararlı veya izinsiz içerik, taciz, telif hakkı ihlali ve hizmetin güvenliğini bozmak yasaktır. İhlal halinde içerikler kaldırılabilir veya hesap erişimi sınırlandırılabilir.",
  "Hesabınızı uygulama ayarlarından veya web üzerinden silme talebinde bulunarak silebilirsiniz. Ortak aile kayıtlarının saklanmasına ilişkin ayrıntılar Gizlilik Politikası’nda açıklanır. Bu koşullar yürürlükteki mevzuattan doğan zorunlu tüketici haklarınızı ortadan kaldırmaz.",
  "İletişim ve ihlal bildirimi: lunaacademy2026@gmail.com"
];
export function TermsModal({open,close}:{open:boolean;close:()=>void}){
 const c=useColors();
 return <Modal visible={open} animationType="slide" onRequestClose={close}>
  <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
   <ScrollView contentContainerStyle={{padding:24,gap:14,width:'100%',maxWidth:520,alignSelf:'center'}}>
    <T kind="title">Kullanım Koşulları</T>
    {terms.map((part,i)=><T key={i}>{part}</T>)}
    <Btn primary label="Kapat" on={close}/>
   </ScrollView>
  </SafeAreaView>
 </Modal>;
}
export function Legal({support=false}:{support?:boolean}){
 const [message,setMessage]=useState('');
 const [termsOpen,setTermsOpen]=useState(false);
 async function open(url:string){
  try{await Linking.openURL(url)}catch{setMessage('Bağlantı açılamadı. '+email+' adresinden bize ulaşabilirsin.')}
 }
 if(support)return <>
  <T kind="section">Destek</T>
  <T>Yayıncı ve veri sorumlusu · Murat Engin</T>
  <T>{email}</T>
  <Btn label="Destek e-postası yaz" icon="mail-outline" on={()=>void open('mailto:'+email+'?subject=planO%20destek')}/>
  <T kind="small">Mesajına sorunun hangi adımda olduğunu ve telefon modelini ekleyebilirsin. Şifre, doğrulama kodu veya çocuklara ait hassas belge gönderme.</T>
  {base&&<Btn label="Destek sayfası" icon="open-outline" on={()=>void open(base+'/support/')}/>}
  <T kind="section">Uygulamaya erişemiyorsan</T>
  <T kind="small">Hesabında kullandığın e-posta adresinden hesap silme talebi gönderebilirsin. Hesap sahipliğini doğrulamamız gerekebilir.</T>
  <Btn label="Silme talebi e-postası" on={()=>void open('mailto:'+email+'?subject=planO%20hesap%20silme%20talebi')}/>
  {!!message&&<State text={message}/>}
 </>;
 return <>
   {policy.map((part,i)=><T key={i} kind={part.heading?'section':'small'}>{part.text}</T>)}
   <Box>
    <T bold>Belge analizi izni</T>
    <T kind="small">İznini geri aldığında bir sonraki analizden önce tekrar sorulur.</T>
    <Btn label="Analiz iznimi geri al" on={()=>void revokeAiConsent().then(()=>setMessage('Belge analizi izni geri alındı.')).catch(()=>setMessage('İzin tercihi güncellenemedi.'))}/>
   </Box>
   <Btn label="Kullanım Koşulları" on={()=>setTermsOpen(true)}/>
   <TermsModal open={termsOpen} close={()=>setTermsOpen(false)}/>
   {base&&<Btn label="Web gizlilik politikası" icon="open-outline" on={()=>void open(base+'/privacy/')}/>}
   <Btn label="Gizlilik talebi gönder" icon="mail-outline" on={()=>void open('mailto:'+email+'?subject=planO%20gizlilik%20talebi')}/>
   {!!message&&<State text={message}/>}
 </>;
}
