import {clearReminders} from '../src/reminders';
import {Planner,demoStore} from '../src/Planner';
import {FamilyPlanner} from '../src/FamilyPlanner';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../src/supabase';
import { familyInput, validEmail, validToken } from '../../../packages/contracts/onboarding';

type Family = {id:string; name:string; children:{id:string; display_name:string; grade_level:number}[]};
function Action({label,onPress,disabled,quiet=false}:{label:string;onPress:()=>void;disabled?:boolean;quiet?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.button,quiet&&s.quiet,(pressed||disabled)&&s.dim]}>
    <Text style={[s.cta,quiet&&s.link]}>{label}</Text>
  </Pressable>;
}
function useRequest(){
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function run(task:()=>Promise<void>,message:string){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try{await task()}catch{setError(message)}
    finally{lock.current=false;setBusy(false)}
  }
  return {busy,run,setError,feedback:<>{busy&&<ActivityIndicator color="#186553"/>}
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}</>};
}
function Login(){
  const [demo,setDemo]=useState(false);
  const [store]=useState(demoStore);
  const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState('');
  const [seconds,tick]=useState(0);
  const {busy,run,setError,feedback}=useRequest();
  useEffect(()=>{
    if(!seconds)return;
    const timer=setTimeout(()=>tick(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);
  const send=()=>run(async()=>{
    const address=email.trim();
    const {error}=await supabase.auth.signInWithOtp({email:address,options:{emailRedirectTo:'parentos://auth/confirm'}});
    if(error)throw error;
    setSent(address);setCode('');tick(60);
  },'E-posta gönderilemedi. Adresi ve bağlantını kontrol edip biraz sonra tekrar dene.');
  const verify=()=>run(async()=>{
    const {error,data}=await supabase.auth.verifyOtp({email:sent,token:code,type:'email'});
    if(error||!data.session)throw error;
  },'Kod doğrulanamadı. Bağlantını kontrol et ve en son gelen kodu kullan.');
  if(demo)return <><Planner demo store={store}/><Action quiet label="Girişe dön" onPress={()=>setDemo(false)}/></>;
  return <>
    <Text style={s.title}>{sent?'E-postanı kontrol et':'ParentOS’a hoş geldin'}</Text>
    <Text style={s.body}>{sent?sent+' adresine gelen bağlantıyı bu telefonda aç. E-postada kod varsa aşağıya girebilirsin.':'Ailene özel alanı açmak için e-posta adresini doğrula.'}</Text>
    {sent?<><Text style={s.label}>Doğrulama kodu</Text>
      <TextInput accessibilityLabel="Doğrulama kodu" autoComplete="one-time-code" keyboardType="number-pad" editable={!busy}
        style={s.input} maxLength={10} value={code} onChangeText={v=>setCode(v.replace(/\D/g,''))}/>
      {feedback}
      <Action label="Kodla giriş yap" disabled={busy||!validToken(code)} onPress={verify}/>
      <Action quiet label={seconds?'Yeniden göndermek için '+seconds+' sn bekle':'Tekrar gönder'} disabled={busy||seconds>0} onPress={send}/>
      <Action quiet label="E-postayı değiştir" disabled={busy} onPress={()=>{setSent('');setCode('');setError('')}}/>
    </>:<><Text style={s.label}>E-posta adresin</Text>
      <TextInput accessibilityLabel="E-posta adresin" autoComplete="email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
        placeholder="veli@ornek.com" placeholderTextColor="#738481" style={s.input} editable={!busy} value={email} onChangeText={setEmail}/>
      {feedback}<Action label="Giriş e-postası gönder" onPress={send} disabled={busy||!validEmail(email)}/>
    </>}
    {!sent&&<Action quiet disabled={busy} label="Hesapsız dene" onPress={()=>setDemo(true)}/>}
  </>;
}
function Household(){
  const [families,setFamilies]=useState<Family[]|null>(null);
  const [attempt,retry]=useState(0),[failed,setFailed]=useState(false);
  const [name,setName]=useState('Ailem'),[child,setChild]=useState(''),[grade,setGrade]=useState(0);
  const {busy,run,feedback}=useRequest();
  const input=familyInput(name,child,grade);
  function reload(){setFailed(false);setFamilies(null);retry(n=>n+1)}
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    let live=true;
    void supabase.from('families').select('id,name,children(id,display_name,grade_level)')
      .abortSignal(controller.signal).then(({data,error})=>{
        clearTimeout(timeout);
        if(!live)return;
        if(error||!data)setFailed(true);else setFamilies(data);
      });
    return ()=>{live=false;clearTimeout(timeout);controller.abort()};
  },[attempt]);
  const create=()=>run(async()=>{
    if(!input)return;
    const {error}=await supabase.rpc('create_family_with_child',input);
    if(error&&!error.message.includes('ALREADY_MEMBER'))throw error;
    setChild('');setGrade(0);reload();
  },'Profil kaydedilemedi. Bağlantını kontrol edip tekrar dene.');
  return <>
    {failed?<><Text style={s.body}>Aile bilgilerine ulaşamadık.</Text><Action label="Tekrar dene" onPress={reload}/></>
    :!families?<ActivityIndicator accessibilityLabel="Profil yükleniyor"/>
    :families.length?families.map(f=><View key={f.id} style={s.group}>
      <Text style={s.label}>{f.name}</Text><FamilyPlanner family={f.id}/>
      <Text style={s.body}>Çocuk profilleri</Text>
      {f.children.map(c=><View key={c.id} style={s.card}><Text style={s.person}>{c.display_name}</Text>
        <Text style={s.body}>{c.grade_level}. sınıf</Text></View>)}
      {!f.children.length&&<Text>Henüz çocuk profili yok.</Text>}
    </View>):<>
      <Text style={s.title}>Aileni tanıyalım</Text>
      <Text style={s.body}>Çocuğun için bir takma ad yeterli. Soyadı ve okul bilgisi gerekmez.</Text>
      <Text style={s.label}>Aile adı</Text>
      <TextInput accessibilityLabel="Aile adı" value={name} maxLength={100} editable={!busy} onChangeText={setName} style={s.input}/>
      <Text style={s.label}>Çocuğun takma adı</Text>
      <TextInput accessibilityLabel="Çocuğun takma adı" value={child} maxLength={80} editable={!busy} onChangeText={setChild} style={s.input}/>
      <Text style={s.label}>Kaçıncı sınıfta?</Text>
      {[1,5].map(start=><View style={s.row} key={start}>{[0,1,2,3].map(i=>{
        const n=start+i;
        return <Pressable key={n} accessibilityRole="button" accessibilityLabel={n+'. sınıf'} accessibilityState={{selected:n===grade}}
          disabled={busy} onPress={()=>setGrade(n)} style={[s.choice,n===grade&&s.selected]}>
          <Text style={n===grade?s.cta:s.label}>{n}</Text></Pressable>;
      })}</View>)}
      <Action label="Profili oluştur" disabled={!input||busy} onPress={create}/>
    </>}
    {feedback}
    <Action quiet label="Çıkış yap" disabled={busy} onPress={()=>run(async()=>{
      await clearReminders().catch(()=>undefined);
      const {error}=await supabase.auth.signOut({scope:'local'});if(error)throw error;
    },'Çıkış yapılamadı. Lütfen tekrar dene.')}/>
  </>;
}
export default function Home(){
  const [uid,setUid]=useState<string|null>();
  useEffect(()=>{
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_,session)=>setUid(session?.user.id??null));
    return ()=>subscription.unsubscribe();
  },[]);
  return <SafeAreaView style={s.page}><KeyboardAvoidingView style={s.page} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <Text style={s.brand}>Parent<Text style={s.accent}>OS</Text></Text>
      {uid===undefined?<ActivityIndicator/>:uid?<Household key={uid}/>:<Login/>}
    </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:'#F7F8F2'},content:{padding:24,gap:14,width:'100%',maxWidth:520,alignSelf:'center'},
  brand:{fontWeight:'800',fontSize:23,color:'#193C38',marginBottom:24},accent:{color:'#AD532C'},
  title:{fontSize:32,fontWeight:'700',letterSpacing:-1,color:'#163B35'},body:{fontSize:17,lineHeight:25,color:'#526763'},
  label:{fontSize:16,fontWeight:'600',color:'#163B35'},input:{backgroundColor:'white',borderWidth:1,borderColor:'#AAC0B9',color:'#163B35',borderRadius:14,padding:16,fontSize:18},
  button:{backgroundColor:'#196856',padding:16,borderRadius:16,alignItems:'center'},quiet:{backgroundColor:'transparent'},
  cta:{color:'white',fontWeight:'700',fontSize:17},link:{color:'#196856'},dim:{opacity:0.55},
  row:{flexDirection:'row',gap:10},choice:{flex:1,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:'#DFEBE5'},
  selected:{backgroundColor:'#196856'},group:{gap:14},card:{padding:22,borderRadius:22,gap:6,backgroundColor:'#DEF0E5'},
  person:{fontSize:23,fontWeight:'700',color:'#163B35'},error:{color:'#A62B28',fontSize:16}
});
