import React,{useEffect} from 'react';
import * as SplashScreen from 'expo-splash-screen';
import {Image,View} from 'react-native';
import {T,useColors} from './Design';

const mottos:Record<string,string> = {
  "tr": "Hatırlamaya çalışma, yaşamaya bak!",
  "en": "Leave the reminders to us. Enjoy the moment!",
  "de": "Wir denken dran. Genieß den Moment!",
  "fr": "On y pense pour vous. Profitez de la vie !",
  "es": "Nosotros te lo recordamos. ¡Tú disfruta!",
  "it": "Ci pensiamo noi. Tu goditi la vita!",
  "pt": "A gente lembra. Você aproveita a vida!",
  "ar": "دع التذكير لنا، واستمتع بلحظاتك!"
};
export function greeting(){
 const greetings:Record<string,string>={tr:'Merhaba, ben O!',en:'Hi, I’m O!',de:'Hallo, ich bin O!',fr:'Bonjour, moi c’est O !',es:'¡Hola, soy O!',it:'Ciao, sono O!',pt:'Olá, sou O!',ar:'مرحبًا، أنا O!'};
 return greetings[Intl.DateTimeFormat().resolvedOptions().locale.split(/[-_]/)[0].toLowerCase()]??greetings.en;
}
export function motto(){
 const language=Intl.DateTimeFormat().resolvedOptions().locale.split(/[-_]/)[0].toLowerCase();
 return mottos[language]??mottos.en;
}

export function Brand({splash=false}:{splash?:boolean}){
 const c=useColors();
 return <View style={{flexDirection:splash?'column':'row',alignItems:'center',gap:splash?16:10}}>
   <Image accessible={false} source={require('../assets/icon.png')} style={{width:splash?88:42,height:splash?88:42,borderRadius:splash?24:12}}/>
   <View style={{gap:3,alignItems:splash?'center':'flex-start',flexShrink:1}}>
     <T kind={splash?'title':'section'} color={splash?'#FFF4E6':c.ink}>Plan<T kind={splash?'title':'section'} color="#FF963C">O</T></T>
     <T kind="tiny" color={splash?'#FFF4E6':c.muted}>{motto()}</T>
   </View>
 </View>;
}
export function useLaunchReady(ready:boolean){
 useEffect(()=>{
   if(ready)void SplashScreen.hideAsync().catch(()=>{});
 },[ready]);
}
