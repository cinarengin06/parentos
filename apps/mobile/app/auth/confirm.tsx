import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../src/supabase';

let pending: {code:string; task:Promise<boolean>} | undefined;
function exchange(code:string){
  if (pending?.code===code) return pending.task;
  const task=supabase.auth.exchangeCodeForSession(code)
    .then(({data,error})=>!!data.session&&!error)
    .catch(()=>false)
    .finally(()=>{if(pending?.code===code) pending=undefined;});
  pending={code,task};
  return task;
}
export default function Confirm(){
  const {code}=useLocalSearchParams<{code?:string}>();
  const router=useRouter();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(typeof code!=='string'||!code){setFailed(true);return}
    let active=true;
    void exchange(code).then(ok=>{
      if(!active)return;
      if(ok)router.replace('/');else setFailed(true);
    });
    return ()=>{active=false};
  },[code,router]);
  return <View style={{flex:1,backgroundColor:'#F7F8F2',justifyContent:'center',padding:28,gap:20}}>
    {failed?<><Text accessibilityRole="alert" style={{fontSize:18,color:'#163B35'}}>Bağlantı doğrulanamadı. Girişi başlattığın telefonda en son gelen e-postayı aç veya yeni bir bağlantı iste.</Text>
      <Button title="Girişe dön" onPress={()=>router.replace('/')}/></>:<ActivityIndicator accessibilityLabel="Giriş doğrulanıyor"/>}
  </View>;
}
