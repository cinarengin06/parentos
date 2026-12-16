import React,{useEffect,useRef,useState} from 'react';
import {Animated,AccessibilityInfo,Image,ScrollView,View,Text} from 'react-native';
import {Btn,Line,T,useColors} from './Design';


const pages=[
 ['school','Okul hayatı tek yerde','Ödevleri, sınavları ve ödemeleri günün planında gör.'],
 ['calendar','Birlikte planlayın','Haftayı takvimde gözden geçir. Yaklaşan işler için hatırlatma kur.'],
 ['documents','Duyurudan plana','Bir belge seç, önerilen işleri kontrol et. Yalnızca onayladıkların plana girer.'],
 ['people','Her çocuğa kendi planı','Kardeşlerin programını ayrı incele, gelişim notlarını kendine sakla.']
];
export function Welcome({finish,demo}:{finish:()=>void;demo:()=>void}){
 const c=useColors();
 const [step,set]=useState(0);
 const opacity=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
   let mounted=true;
   AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{
     if(mounted&&!reduce){opacity.setValue(0.6);Animated.timing(opacity,{toValue:1,duration:280,useNativeDriver:true}).start();}
   }).catch(()=>{});
   return ()=>{mounted=false};
 },[step]);
 const page=pages[step-1];
 return <ScrollView contentContainerStyle={{flexGrow:1,justifyContent:'center',maxWidth:560,width:'100%',alignSelf:'center',paddingVertical:24,gap:22}}>
   <Animated.View style={{opacity,alignItems:'center',gap:16}}>
    {!page ? <>
     <Image source={require('../assets/icon.png')} style={{width:82,height:82,borderRadius:24}}/>
     <Text accessibilityRole="header" style={{fontFamily:'Nunito',fontSize:46,color:c.ink,letterSpacing:-2}}>Parent<Text style={{color:c.accent}}>OS</Text></Text>
     <Text style={{fontFamily:'Inter',textAlign:'center',color:c.ink,fontSize:21}}>Family life,{'\n'}<Text style={{fontStyle:'italic'}}>beautifully organized.</Text></Text>
     <View style={{width:'100%',aspectRatio:1.5,overflow:'hidden'}}><Image source={require('../assets/family.jpg')} style={{width:'100%',height:'100%'}}/></View>
    </> : <>
     <View style={{width:'76%',maxWidth:320,aspectRatio:1,borderRadius:48,overflow:'hidden'}}>
       <Image accessible={false} source={require('../assets/intro.png')}
         style={{position:'absolute',width:'200%',height:'200%',left:step%2===0?'-100%':0,top:step>2?'-100%':0}}/>
     </View>
     <View style={{paddingHorizontal:28,gap:12,alignItems:'center'}}>
      <T kind="title">{page[1]}</T><T>{page[2]}</T>
      <Line>{pages.map((p,i)=><View key={p[0]} style={{height:8,width:i===step-1?24:8,borderRadius:8,backgroundColor:i===step-1?c.accent:c.border}}/>)}</Line>
     </View>
    </>}
   </Animated.View>
   <View style={{paddingHorizontal:24,gap:6}}>
    <Btn primary label={step===4?'Hemen başlayalım':step?'Devam':'Başla'} icon="arrow-forward" on={()=>step===4?finish():set(step+1)}/>
    <Btn compact label="Giriş yap veya kayıt ol" on={finish}/>
    <Btn compact label="Hesapsız dene" on={demo}/>
   </View>
 </ScrollView>
}
