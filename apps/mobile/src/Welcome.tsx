import {Wordmark} from './Wordmark';
import { KeyboardScrollView } from "./KeyboardForm";
import React,{useEffect,useRef} from 'react';
import {Animated,Image,Pressable,Text,View} from 'react-native';

export function Welcome({email,family,demo}:{email:()=>void;family:()=>void;demo:()=>void}){
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{Animated.timing(progress,{toValue:1,duration:320,useNativeDriver:true}).start()},[progress]);
 const en=(Intl.DateTimeFormat().resolvedOptions().locale||'tr').toLowerCase().startsWith('en');
 const c={bg:'#F6F5EF',ink:'#25312D',green:'#284D46',gold:'#E9B875'};
 function action(label:string,onPress:()=>void,primary=false){
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>({minHeight:52,borderRadius:28,
    alignItems:'center',justifyContent:'center',backgroundColor:primary?c.green:'transparent',
    borderWidth:primary?0:1,borderColor:'#D8E1D8',opacity:pressed?0.7:1,paddingHorizontal:14})}>
    <Text style={{color:primary?'#FFFFFF':c.ink,fontSize:16,fontWeight:'700',textAlign:'center'}}>{label}</Text>
  </Pressable>;
 }
 return <KeyboardScrollView contentContainerStyle={{flexGrow:1,backgroundColor:c.bg,paddingHorizontal:24,paddingVertical:24,justifyContent:'center'}}>
  <Animated.View style={{maxWidth:480,width:'100%',alignSelf:'center',gap:20,opacity:progress,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
   <Text accessibilityRole="header" style={{fontSize:25,fontWeight:'800',color:c.green}}><Wordmark/></Text>
   <Text accessibilityRole="header" style={{color:c.ink,fontSize:27,lineHeight:33,fontWeight:'800'}}>{en?"Let’s plan your child’s school life together":"Çocuğunuzun okul hayatını birlikte planlayalım."}</Text>
   <Image accessible={false} source={require('../assets/onboarding-welcome.png')} resizeMode="contain" style={{width:'100%',height:220}}/>
   <Text style={{color:'#53645D',fontSize:15,lineHeight:22}}>{en?'Add school information and make ':'Okuldan gelen bilgileri ekleyerek '}<Wordmark/>{en?' your own.':'’yu kişiselleştirin.'}</Text>
   <View style={{gap:12}}>
    {action(en?'Continue with email':'E-posta ile giriş',email,true)}
    {action(en?'Have a family code? Sign in':'Aile kodun var mı? Giriş yap',family)}
    {action(en?'Free demo':'Ücretsiz Demo',demo)}
   </View>
  </Animated.View>
 </KeyboardScrollView>;
}
