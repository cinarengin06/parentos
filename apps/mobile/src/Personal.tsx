import {CalendarField} from './CalendarField';
import React,{useEffect,useRef,useState} from 'react';
import {Image,AccessibilityInfo,Animated,PanResponder,Pressable,View,Text,Easing} from 'react-native';
import {offset,dayLabel} from '../../../packages/contracts/calendar';
import {Btn,Line,T,useColors} from './Design';
import {Glyph} from './Glyph';
import type {Book} from './school';

export const symbols=['🦊','🐼','🐨','🦁','🐬','🦉','🐯','🐰'];
export const tints=['#FFD1BE','#BEE7E2','#FFE29B','#CFD9FF','#F2CDF2','#BEE6FF'];
export const tintNames=['Mercan','Nane','Güneş','Lavanta','Leylak','Gökyüzü'];
export function avatar(book:Book,id:string){
  const n=Array.from(id).reduce((acc,ch)=>(acc*31+ch.charCodeAt(0))%997,0);
  return book.avatars?.[id]||{symbol:n%symbols.length,tint:n%tints.length};
}
export function Avatar({symbol,tint,photo,size=46,circle=false}:{symbol:number;tint:number;photo?:string;size?:number;circle?:boolean}){
  const frame={width:size,height:size,borderRadius:circle?size/2:18};
  if(photo)return <Image source={{uri:'data:image/jpeg;base64,'+photo}} style={frame}/>;
  return <View style={{...frame,alignItems:'center',justifyContent:'center',backgroundColor:tints[tint]}}>
    <T kind="title">{symbols[symbol]}</T>
  </View>;
}
export function MenuRow({icon,title,on,value}:{icon:string;title:string;on:()=>void;value?:string}){
  const c=useColors();
  return <Pressable accessibilityRole="button" onPress={on} style={({pressed})=>({minHeight:48,opacity:pressed?0.6:1,justifyContent:'center'})}>
    <Line><Glyph name={icon} color={c.ink}/><View style={{flex:1}}><T bold>{title}</T></View>
    {!!value&&<T kind="small" color={c.muted}>{value}</T>}<Glyph name="chevron-forward" color={c.muted} size={16}/></Line>
  </Pressable>;
}
const completedLabels:Record<string,string>={
  Etkinlik:'Etkinlik tamamlandı!', Ödev:'Ödev tamamlandı!', Sınav:'Sınav tamamlandı!',
  Ödeme:'Ödeme tamamlandı!', Proje:'Proje tamamlandı!', Toplantı:'Toplantı tamamlandı!',
  'İzin ve onay':'İzin işlemi tamamlandı!', Malzeme:'Malzemeler hazır!',
};
export function Completion({category,title,onUndo,onClose}:{
  category:string;title:string;onUndo:()=>void;onClose:()=>void;
}){
  const c=useColors();
  const label=completedLabels[category]||'Görev tamamlandı!';
  const burst=useRef(new Animated.Value(1)).current;
  const badge=useRef(new Animated.Value(1)).current;
  const fade=useRef(new Animated.Value(1)).current;
  const close=useRef(onClose);
  close.current=onClose;
  useEffect(()=>{
    let live=true;
    let timeout:ReturnType<typeof setTimeout>|undefined;
    AccessibilityInfo.isScreenReaderEnabled().then(reader=>{
      if(live&&reader)AccessibilityInfo.announceForAccessibility(label+' '+title+'. Geri al seçeneği var.');
    }).catch(()=>{});
    AccessibilityInfo.isReduceMotionEnabled().catch(()=>true).then(reduce=>{
      if(!live)return;
      if(!reduce){
        burst.setValue(0);
        badge.setValue(0.4);
        Animated.parallel([
          Animated.spring(badge,{toValue:1,friction:4,tension:125,useNativeDriver:true}),
          Animated.timing(burst,{toValue:1,duration:950,easing:Easing.out(Easing.quad),useNativeDriver:true}),
        ]).start();
      }
      timeout=setTimeout(()=>{
        if(reduce){close.current();return;}
        Animated.timing(fade,{toValue:0,duration:220,useNativeDriver:true}).start(({finished})=>{
          if(live&&finished)close.current();
        });
      },3000);
    });
    return ()=>{live=false;clearTimeout(timeout);burst.stopAnimation();badge.stopAnimation();fade.stopAnimation()};
  },[burst,badge,fade,label,title]);
  return <Animated.View style={{opacity:fade,position:'absolute',bottom:'100%',marginBottom:14,
    alignSelf:'center',width:'94%',maxWidth:520,borderRadius:22,backgroundColor:'#102F50',
    paddingLeft:12,paddingRight:4,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:8,
    shadowColor:'#07172A',shadowOffset:{width:0,height:5},shadowOpacity:0.22,shadowRadius:10,elevation:6}}>
    <View pointerEvents="none" style={{width:42,height:42,alignItems:'center',justifyContent:'center'}}>
      {Array.from({length:12},(_,i)=>{
        const angle=(i/11)*Math.PI;
        const height=52+(i%4)*13;
        return <Animated.View key={i} style={{position:'absolute',width:5,height:i%2?10:5,borderRadius:3,
          backgroundColor:[c.accent,c.sunshine,'#92DFD4','#FFF4E6'][i%4],
          opacity:burst.interpolate({inputRange:[0,0.1,0.6,1],outputRange:[0,1,1,0]}),
          transform:[
            {translateX:burst.interpolate({inputRange:[0,1],outputRange:[0,26+56*Math.cos(angle)]})},
            {translateY:burst.interpolate({inputRange:[0,0.72,1],outputRange:[0,-30-height*Math.sin(angle),-height*Math.sin(angle)]})},
            {rotate:burst.interpolate({inputRange:[0,1],outputRange:['0deg',i%2?'280deg':'-240deg']})},
          ]}}/>;
      })}
      <Animated.View style={{width:40,height:40,borderRadius:20,backgroundColor:c.sunshine,
        alignItems:'center',justifyContent:'center',transform:[{scale:badge}]}}>
        <Glyph name="checkmark" color={c.onAccent} size={28}/>
      </Animated.View>
    </View>
    <View style={{flex:1,gap:3}}>
      <T color={c.white} bold>{label}</T>
      <Text numberOfLines={2} style={{color:'#D6E5F6',fontFamily:'Inter',fontSize:13}}>{title}</Text>
    </View>
    <Pressable accessibilityRole="button" onPress={onUndo} style={{minHeight:48,justifyContent:'center'}}>
      <T color={c.sunshine} bold kind="small">Geri al</T>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Bildirimi kapat" onPress={onClose}
      style={{width:44,minHeight:48,justifyContent:'center',alignItems:'center'}}>
      <Glyph name="close" size={20} color={c.white}/>
    </Pressable>
  </Animated.View>;
}

// The drag handle and destination cells share one coordinate space.
export function MoveDate({date,onMove,scroll}:{date:string;onMove:(d:string)=>void;scroll:(enabled:boolean)=>void}){
  const c=useColors();
  const [week,setWeek]=useState(()=>offset(date,-((new Date(date).getUTCDay()+6)%7)));
  const [target,highlight]=useState(-1);
  const [choice,choose]=useState('');
  const size=useRef({width:0,height:0});
  const point=useRef(new Animated.ValueXY()).current;
  const origin=useRef({x:0,y:0});
  function index(dx:number,dy:number){
    const {width,height}=size.current;
    const x=origin.current.x+dx,y=origin.current.y+dy;
    return width>0&&x>=0&&x<width&&y>=0&&y<=height?Math.floor(x*7/width):-1;
  }
  function reset(){scroll(true);highlight(-1);point.setValue({x:0,y:0})}
  const pan=React.useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{scroll(false);choose('')},
    onPanResponderMove:(_,g)=>{point.setValue({x:g.dx,y:g.dy});highlight(index(g.dx,g.dy))},
    onPanResponderRelease:(_,g)=>{
      const i=index(g.dx,g.dy);
      if(i>=0)choose(offset(week,i));
      reset();
    },
    onPanResponderTerminate:reset,
    onPanResponderTerminationRequest:()=>false,
  }),[week,scroll,point]);
  return <View style={{gap:8}}>
    <CalendarField label="Tarihi değiştir" value={dayLabel(choice||date)} optional={false} onChangeText={v=>{
      const d=v.split('.').reverse().join('-');
      choose(d);setWeek(offset(d,-((new Date(d).getUTCDay()+6)%7)));
    }}/>
    <T kind="small">Alttaki kartı güne sürükle veya bir gün seç.</T>
    <Line>
      <Btn compact label="‹ Hafta" on={()=>{setWeek(offset(week,-7));choose('')}}/>
      <View style={{flex:1}}><T kind="small">{dayLabel(week)}</T></View>
      <Btn compact label="Hafta ›" on={()=>{setWeek(offset(week,7));choose('')}}/>
    </Line>
    <View>
      <View style={{flexDirection:'row'}} onLayout={e=>{size.current=e.nativeEvent.layout}}>
        {['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map((label,i)=>{
          const d=offset(week,i), hot=i===target||choice===d;
          return <Pressable key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d)} accessibilityState={{selected:hot}}
            onPress={()=>choose(d)} style={{flex:1,borderRadius:12,minHeight:58,alignItems:'center',justifyContent:'center',backgroundColor:hot?c.accent:d===date?c.sage:c.surface}}>
            <T kind="tiny" color={hot?c.onAccent:c.muted}>{label}</T><T bold color={hot?c.onAccent:c.ink}>{Number(d.slice(-2))}</T>
          </Pressable>;
        })}
      </View>
      <Animated.View {...pan.panHandlers} onLayout={e=>{
        const {x,y,width,height}=e.nativeEvent.layout;origin.current={x:x+width/2,y:y+height/2};
      }} style={{transform:point.getTranslateTransform(),alignSelf:'center',marginTop:10,padding:12,borderRadius:16,backgroundColor:c.hero,opacity:target>=0?0.55:1}}>
        <View pointerEvents="none"><Line><Glyph name="move" color={c.white}/><T bold color={c.white}>{dayLabel(date)}</T></Line></View>
      </Animated.View>
    </View>
    {!!choice&&choice!==date&&<Btn primary label={dayLabel(choice)+' tarihine taşı'} on={()=>onMove(choice)}/>}
  </View>;
}
