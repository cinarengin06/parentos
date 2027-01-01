import React,{useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated,View} from 'react-native';
import {Glyph} from './Glyph';
import {Line,T,useColors} from './Design';
export function AnalysisFlow({stage,message}:{stage:number;message?:string}){
 const c=useColors(),pulse=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
  let live=true,loop:Animated.CompositeAnimation|undefined;
  AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{
   if(!live||reduce)return;
   loop=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:0.45,duration:650,useNativeDriver:true}),Animated.timing(pulse,{toValue:1,duration:650,useNativeDriver:true})]));loop.start();
  }).catch(()=>{});
  return ()=>{live=false;loop?.stop()};
 },[pulse]);
 return <View style={{gap:18,paddingVertical:12}}>
   <Line><Animated.View style={{opacity:pulse,padding:14,borderRadius:18,backgroundColor:c.sage}}><Glyph name="document-text-outline" color={c.ink} size={30}/></Animated.View>
    <View style={{flex:1,gap:4}}><T kind="section">Belgeniz inceleniyor</T><T kind="small" color={c.muted}>{message||'Önemli bilgileri incelemeniz için hazırlıyoruz.'}</T></View>
   </Line>
   <Line>{[0,1,2].map(i=><Animated.View key={i} style={{height:6,flex:1,borderRadius:4,backgroundColor:stage>i?c.accent:c.sage,opacity:stage===i?pulse:1}}/>)}</Line>
   {['Belge okunuyor','Bilgiler inceleniyor','İncelemeniz için hazırlanıyor'].map((label,i)=><Line key={label}>
     <Glyph name={stage>i?'checkmark-circle':stage===i?'time-outline':'ellipse-outline'} color={stage>=i?c.ink:c.muted}/>
     <T kind="small" color={stage>=i?c.ink:c.muted}>{stage>i?label.replace('okunuyor','okundu').replace('inceleniyor','incelendi').replace('hazırlanıyor','hazırlandı'):label}</T>
   </Line>)}
 </View>;
}

export function Reveal({children,delay=0}:{children:React.ReactNode;delay?:number}){
 const value=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
  let live=true;
  AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{
   if(!live||reduce)return;
   value.setValue(0);
   Animated.timing(value,{toValue:1,duration:260,delay:Math.min(delay,500),useNativeDriver:true}).start();
  }).catch(()=>{});
  return ()=>{live=false;value.stopAnimation()};
 },[value,delay]);
 return <Animated.View style={{opacity:value,transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}}>{children}</Animated.View>;
}
