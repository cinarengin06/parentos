import React,{useEffect,useRef} from 'react';
import {AccessibilityInfo,Animated} from 'react-native';
import {Progress} from './Design';
export function AnalysisFlow({stage,message}:{stage:number;message?:string}) {
  return <Progress large label={message || "Belgeniz inceleniyor…"} stage={stage}
    stages={["Belge okunuyor","Bilgiler inceleniyor","İncelemeniz için hazırlanıyor"]}/>;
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
