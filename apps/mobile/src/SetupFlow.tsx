import {Wordmark} from './Wordmark';
import { KeyboardScrollView } from "./KeyboardForm";
import {loadSharedSchool,saveSharedSchool} from './sharedSchool';
import {mergeSchoolDocument} from './school';
import React,{useEffect,useRef,useState} from 'react';
import {Animated,Image,Platform,Pressable,Text,View} from 'react-native';
import {Inbox} from './Inbox';
import {OnboardingTheme} from './Design';
import {loadBook,saveBook} from './Archive';
import {emptyBook,type Book} from './school';
import {importSchoolMaterial} from './SchoolPlan';
import {useLaunchReady} from './Brand';
import type {Journal} from './Growth';
import type {Store} from './Planner';
import type {Row} from '../../../packages/contracts/semantic';

const pages=[
 {type:'Ders programı',title:'Ders Programı’nı Yükleyin',body:'Haftalık ders programını ekleyerek planlamaya başlayalım.',enTitle:'Upload the lesson schedule',enBody:'Start by adding the weekly lesson schedule.',image:require('../assets/onboarding-lessons.png')},
 {type:'Akademik takvim',title:'Akademik Takvim’i Yükleyin',body:'Önemli tarihleri takip edin.',enTitle:'Upload the academic calendar',enBody:'Keep track of important school dates.',image:require('../assets/onboarding-academic.png')},
 {type:'Sınav konuları',title:'Sınav Takvimi’ni Yükleyin',body:'Sınav tarihlerini ve konularını kaydedin.',enTitle:'Upload the exam calendar',enBody:'Keep exam dates and topics together.',image:require('../assets/onboarding-exam.png')},
 {type:'Duyuru yükle',title:'Duyuruları Yükleyin',body:'Okul duyurularını kaçırmayın.',enTitle:'Upload school announcements',enBody:'Keep up with school announcements.',image:require('../assets/onboarding-notice.png')},
];
export function SetupFlow({familyId,owner,profiles,step,advance,store}:{familyId:string;owner:string;profiles:Journal['profiles'];step:number;advance:(step:number)=>Promise<void>;store:Store}){
 const [upload,setUpload]=useState(false),[busy,setBusy]=useState(false),[error,fail]=useState(''),[book,setBook]=useState<Book>(),[rows,setRows]=useState<Row[]>([]);
 const opacity=useRef(new Animated.Value(0)).current;
 useLaunchReady(true);
 useEffect(()=>{
  let live=true;
  Promise.all([loadBook(owner).then(b=>loadSharedSchool(familyId,b||emptyBook(),profiles.map(p=>p.id))),store.list()]).then(([b,r])=>{if(live){setBook(b||emptyBook());setRows(r)}}).catch(()=>{if(live)fail('Kurulum bilgileri yüklenemedi.')});
  return ()=>{live=false};
 },[owner,store,familyId,profiles]);
 useEffect(()=>{
  opacity.setValue(0);Animated.timing(opacity,{toValue:1,duration:260,useNativeDriver:true}).start();
  if(Platform.OS!=='web')void import('@react-native-firebase/analytics').then(m=>m.logEvent(m.getAnalytics(),'onboarding_step',{step:Math.min(step+2,7)})).catch(()=>{});
 },[step,opacity]);
 const now=new Date(Date.now()+10800000).toISOString().slice(0,10);
 async function next(){
  if(busy)return;
  setBusy(true);fail('');
  try{await advance(Math.min(step+1,5));setUpload(false)}
  catch{fail('Adım kaydedilemedi. Lütfen tekrar deneyin.')}
  finally{setBusy(false)}
 }
 const page=pages[step];
 const en=(Intl.DateTimeFormat().resolvedOptions().locale||'tr').toLowerCase().startsWith('en');
 if(upload&&page&&book)return <OnboardingTheme><View style={{flex:1,backgroundColor:'#F6F5EF'}}>
  <Inbox saveSchoolRows={async(child,weekly,academic,meals)=>{const next=mergeSchoolDocument(book,child,now,weekly,academic,meals);await saveSharedSchool(familyId,book,next);await saveBook(owner,next);setBook(next)}} onboarding initialType={page.type} owner={owner} profiles={profiles} active={profiles[0]?.id||null}
    rows={rows} demo={false} clearIncoming={()=>{}} back={()=>setUpload(false)} top={()=>{}}
    schoolImport={(mode,input,text,onProgress)=>importSchoolMaterial({book,students:profiles,initial:profiles[0]?.id||null,today:now,demo:false,owner,mode,input,text,
      onProgress:onProgress||(()=>{}),save:async nextBook=>{await saveSharedSchool(familyId,book,nextBook);await saveBook(owner,nextBook);setBook(nextBook);return true}})}
    save={async items=>{await store.save(items);setRows(await store.list())}}
    autoSave={async items=>{const before=await store.list();await store.save(items);const after=await store.list();setRows(after);const ids=new Set(before.map(r=>r.id));return after.filter(r=>!ids.has(r.id))}}
    onApproved={next}/>
 </View></OnboardingTheme>;
 function action(label:string,onPress:()=>void,primary=false){
  return <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={({pressed})=>({minHeight:52,borderRadius:26,
   alignItems:'center',justifyContent:'center',backgroundColor:primary?'#284D46':'#EFEEE7',padding:12,opacity:busy||pressed?0.65:1})}>
   <Text style={{fontSize:16,fontWeight:'700',color:primary?'#FFF':'#25312D',textAlign:'center'}}>{label}</Text>
  </Pressable>;
 }
 return <KeyboardScrollView contentContainerStyle={{flexGrow:1,backgroundColor:'#F6F5EF',padding:24,justifyContent:'center'}}>
  <Animated.View style={{width:'100%',maxWidth:480,alignSelf:'center',gap:18,alignItems:'stretch',opacity}}>
   {step<4&&<View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{flex:1,height:5,borderRadius:3,backgroundColor:'#DFE6D9'}}><View style={{width:`${(step+1)*25}%`,height:5,borderRadius:3,backgroundColor:'#284D46'}}/></View>
    <Text style={{color:'#25312D'}}>{step+1} / 4</Text>
   </View>}
   {page?<><Image source={page.image} accessible={false} resizeMode="contain" style={{width:'100%',height:220}}/>
    <Text accessibilityRole="header" style={{fontSize:25,fontWeight:'800',color:'#25312D',textAlign:'center'}}>{en?page.enTitle:page.title}</Text>
    <Text style={{fontSize:16,lineHeight:23,color:'#53645D',textAlign:'center'}}>{en?page.enBody:page.body}</Text>
    {action(en?'Upload':'Yükle',()=>setUpload(true),true)}
    {action(en?'Skip':'Atla',()=>void next())}
    <Text style={{color:'#53645D',textAlign:'center'}}>{en?"You can add this later in Smart Planning.":"Daha sonra Akıllı Planlama’dan da ekleyebilirsiniz."}</Text>
   </>:<>
    <Image source={require('../assets/onboarding-success.png')} accessible={false} resizeMode="contain" style={{width:'100%',height:220}}/>
    <Text accessibilityRole="header" style={{fontSize:28,fontWeight:'800',color:'#25312D',textAlign:'center'}}>{en?"All set!":"Tebrikler!"}</Text>
    <Text style={{fontSize:16,color:'#53645D',textAlign:'center'}}><Wordmark/>{en?" is ready for your family.":"’yu başarıyla kurdunuz."}</Text>
    {action(en?'Let’s begin':'Başlayalım',()=>void next(),true)}
   </>}
   {!!error&&<Text accessibilityRole="alert" style={{color:'#A12827'}}>{error}</Text>}
  </Animated.View>
 </KeyboardScrollView>;
}
