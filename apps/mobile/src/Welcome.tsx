import {greeting,motto} from './Brand';
import {InputArt,CalendarArt} from './OnboardingArt';
import React,{useEffect,useRef,useState} from 'react';
import {Animated,PanResponder,AccessibilityInfo,Image,ScrollView,View,Pressable} from 'react-native';
import {Btn,Line,T,useColors} from './Design';
import {Glyph} from './Glyph';

const pages=[
 {title:'Okuldan gelenleri ekle',text:'WhatsApp’taki okul duyurusunu Paylaş → PlanO ile gönder. PDF, ekran görüntüsü veya not ekle, istersen kendin yaz.',hint:'Önemli tarihler ve yapılacaklar aile takvimine yerleşsin.',art:2},
 {title:'Ders programı ve akademik takvim',text:'Ders programını ve akademik takvimi yükle. Dersleri, sınavları ve tatilleri aynı takvimde gör.',hint:'Dersler takvimde kalır. Görev listeni doldurmaz.',art:1},
 {title:'Hazırlıkları gözden kaçırma',text:'Ödevleri, ödemeleri ve yaklaşan etkinlikleri takip et. Yarın için gerekenleri tek listede kontrol et.',hint:'Hatırlatmalar için bildirim izni verebilirsin.',art:0},
 {title:'Ailece paylaş, birlikte takip et',text:'Çocuklarını ekle, diğer ebeveyni davet et. İşleri paylaşın ve tamamlananları birlikte görün.',hint:'İlk adımın ana sayfada hazır olacak.',art:3},
];
export function Welcome({finish,demo}:{finish:()=>void;demo:()=>void}){
 const c=useColors(),[step,set]=useState(0);
 const opacity=useRef(new Animated.Value(1)).current;
 const scroll=useRef<ScrollView>(null),heading=useRef<View>(null);
 useEffect(()=>{
  let live=true;
  scroll.current?.scrollTo({y:0,animated:false});
  AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{
   if(live&&!reduce){opacity.setValue(0.5);Animated.timing(opacity,{toValue:1,duration:220,useNativeDriver:true}).start();}
  }).catch(()=>{});
  AccessibilityInfo.announceForAccessibility((step+1)+'. adım. '+pages[step].title);
  return ()=>{live=false;opacity.stopAnimation()};
 },[step,opacity]);
 const page=pages[step];
 const swipe=React.useMemo(()=>PanResponder.create({
   onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)>20&&Math.abs(g.dx)>Math.abs(g.dy)*1.5,
   onPanResponderRelease:(_,g)=>{if(Math.abs(g.dx)>45)set(n=>Math.min(pages.length-1,Math.max(0,n+(g.dx<0?1:-1))))},
 }),[]);
 return <View style={{flex:1,backgroundColor:c.bg}}>
   <ScrollView ref={scroll} contentContainerStyle={{flexGrow:1,padding:24,gap:22,width:'100%',maxWidth:520,alignSelf:'center'}}>
     <View style={{alignItems:'flex-end'}}><Pressable accessibilityRole="button" onPress={finish} style={{minWidth:48,minHeight:44,justifyContent:'center',alignItems:'center'}}><T kind="small" color={c.muted}>Atla</T></Pressable></View>
     <Animated.View {...swipe.panHandlers} style={{opacity,flex:1,justifyContent:'center',gap:24}}>
       {step===0?<InputArt/>:step===1?<CalendarArt/>:<View style={{width:'80%',maxWidth:280,aspectRatio:1,alignSelf:'center',borderRadius:40,overflow:'hidden',backgroundColor:'#FFF4E6'}}>
         <Image accessible={false} source={require('../assets/intro.png')} style={{position:'absolute',width:'200%',height:'200%',left:page.art%2?'-100%':0,top:page.art>=2?'-100%':0}}/>
       </View>}
       <View ref={heading} style={{gap:12}}>
         <T kind="tiny" color={c.muted}>{step+1} / {pages.length}</T>
         <T kind="title">{step===0?greeting():page.title}</T>
         <T>{page.text}</T>
         <Line><Glyph name="checkmark-circle-outline" color={c.gold} size={18}/><T kind="small" color={c.muted}>{step===0?motto():page.hint}</T></Line>
       </View>
     </Animated.View>
     <View style={{gap:12}}>
       <View accessibilityLabel={(step+1)+' / '+pages.length+' adım'} style={{flexDirection:'row',gap:6,justifyContent:'center',paddingVertical:6}}>
         {pages.map((p,i)=><View key={p.title} style={{height:5,width:i===step?24:7,borderRadius:4,backgroundColor:i===step?c.accent:c.border}}/>)}
       </View>
       <Btn label="Örnek kullanım senaryoları" icon="play-circle-outline" on={demo}/>
       <Btn primary label={step===pages.length-1?'E-posta ile başla':'Devam'} icon="arrow-forward" on={()=>step===pages.length-1?finish():set(n=>n+1)}/>
       <Line>
         <View style={{flex:1}}>{step>0&&<Btn compact label="Geri" on={()=>set(n=>n-1)}/>}</View>
         <Btn compact label="Hesabım var" on={finish}/>
       </Line>

     </View>
   </ScrollView>
 </View>;
}
