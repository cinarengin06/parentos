import React,{useState} from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import {Btn,Line,T,useColors} from './Design';
import {Glyph} from './Glyph';
import {clockTime} from '../../../packages/contracts/notifications';

export function TimeField({value,onChange,editable=true,label='Saat'}:{
 value?:string;onChange:(time:string)=>void;editable?:boolean;label?:string;
}){
 const c=useColors(),[open,setOpen]=useState(false);
 const clock=clockTime(value),[hour,minute]=clock.split(':');
 const picker=(name:string,selected:string,count:number,choose:(v:string)=>void)=><View style={{flex:1,gap:4}}>
   <T kind="small" bold>{name}</T>
   <ScrollView nestedScrollEnabled style={{height:152,borderWidth:1,borderRadius:12,borderColor:c.border}}
      contentOffset={{x:0,y:Math.max(0,Number(selected)*36-56)}} keyboardShouldPersistTaps="handled">
     {Array.from({length:count},(_,i)=>String(i).padStart(2,'0')).map(v=>
       <Pressable key={v} accessibilityRole="button" accessibilityLabel={name+' '+v} accessibilityState={{selected:v===selected}}
         onPress={()=>choose(v)} style={{height:36,alignItems:'center',justifyContent:'center',backgroundColor:v===selected?c.accent:'transparent'}}>
         <T bold={v===selected} color={v===selected?c.onAccent:c.ink}>{v}</T>
       </Pressable>)}
   </ScrollView>
 </View>;
 return <View style={{gap:5}}>
   <T kind="small" bold>{label}</T>
   <Pressable accessibilityRole="button" accessibilityLabel={label+' '+clock} accessibilityState={{expanded:open,disabled:!editable}}
     disabled={!editable} onPress={()=>setOpen(!open)}
     style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,borderWidth:1,borderRadius:13,borderColor:open?c.active:c.border,paddingHorizontal:12,backgroundColor:c.surface}}>
     <Glyph name="time-outline" color={c.active}/>
     <View style={{flex:1}}><T>{clock}</T></View>
     <Glyph name={open?'chevron-up':'chevron-down'} size={17} color={c.muted}/>
   </Pressable>
   {open&&editable&&<View style={{gap:8}}>
     <Line>{picker('Saat',hour,24,v=>onChange(v+':'+minute))}{picker('Dakika',minute,60,v=>onChange(hour+':'+v))}</Line>
     <Btn compact label="Tamam" on={()=>setOpen(false)}/>
   </View>}
 </View>;
}
