import React,{useEffect} from 'react';
import * as SplashScreen from 'expo-splash-screen';
import {Image,View} from 'react-native';
import {T,useColors} from './Design';

export function Brand({splash=false}:{splash?:boolean}){
 const c=useColors();
 return <View style={{flexDirection:splash?'column':'row',alignItems:'center',gap:splash?16:10}}>
   <Image accessible={false} source={require('../assets/icon.png')} style={{width:splash?88:42,height:splash?88:42,borderRadius:splash?24:12}}/>
   <View style={{gap:3,alignItems:splash?'center':'flex-start',flexShrink:1}}>
     <T kind={splash?'title':'section'} color={splash?'#FFF4E6':c.ink}>Planimo</T>
     <T kind="tiny" color={splash?'#FFF4E6':c.muted}>Less to remember. More to live.</T>
   </View>
 </View>;
}
export function useLaunchReady(ready:boolean){
 useEffect(()=>{
   if(ready)void SplashScreen.hideAsync().catch(()=>{});
 },[ready]);
}
