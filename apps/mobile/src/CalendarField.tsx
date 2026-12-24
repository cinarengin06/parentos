import React,{useState} from 'react';
import {Keyboard,Pressable,View} from 'react-native';
import {asISO} from '../../../packages/contracts/inbox';
import {dayLabel,monthGrid,offset} from '../../../packages/contracts/calendar';
import {Btn,Line,T,useColors} from './Design';
import {Glyph} from './Glyph';

export function CalendarField({label,value,onChangeText,editable=true,max,optional=true}:{
 label:string;value:string;onChangeText:(date:string)=>void;editable?:boolean;max?:string;optional?:boolean
}){
 const c=useColors();
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10);
 const selected=asISO(value);
 const [month,open]=useState('');
 function choose(date:string){
   onChangeText(date?dayLabel(date):'');
   open('');
 }
 function move(direction:number){
   const next=offset(month+'-01',direction<0?-1:31).slice(0,7);
   if(next>='2000-01'&&next<=(max||'2099-12').slice(0,7))open(next);
 }
 return <View style={{gap:5}}>
   <T kind="small" bold>{label}</T>
   <Pressable accessibilityRole="button" disabled={!editable} accessibilityState={{expanded:!!month,disabled:!editable}}
     onPress={()=>{Keyboard.dismiss();open(month?'':(selected||today).slice(0,7))}}
     style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingHorizontal:12,borderWidth:1,borderRadius:13,borderColor:month?c.active:c.border,backgroundColor:c.surface}}>
     <Glyph name="calendar-outline" color={c.active}/>
     <View style={{flex:1}}><T color={value?c.ink:c.muted}>{value||'Tarih seç'}</T></View>
     <Glyph name={month?'chevron-up':'chevron-down'} size={17} color={c.muted}/>
   </Pressable>
   {!!month&&editable&&<View style={{gap:4}}>
     <Line>
       <Pressable accessibilityRole="button" accessibilityLabel="Önceki ay" onPress={()=>move(-1)} style={{padding:12}}><Glyph name="chevron-back" color={c.ink}/></Pressable>
       <View style={{flex:1,alignItems:'center'}}><T bold kind="small">{new Date(month+'-01T12:00:00Z').toLocaleDateString('tr-TR',{month:'long',year:'numeric'})}</T></View>
       <Pressable accessibilityRole="button" accessibilityLabel="Sonraki ay" onPress={()=>move(1)} style={{padding:12}}><Glyph name="chevron-forward" color={c.ink}/></Pressable>
     </Line>
     <View style={{flexDirection:'row'}}>{['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(d=><View key={d} style={{flex:1,alignItems:'center'}}><T kind="tiny" color={c.muted}>{d}</T></View>)}</View>
     <View style={{flexDirection:'row',flexWrap:'wrap'}}>{monthGrid(month).map(d=>{
       const disabled=d<'2000-01-01'||d>(max||'2099-12-31');
       return <Pressable key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d)} accessibilityState={{selected:d===selected,disabled}} disabled={disabled}
         onPress={()=>choose(d)} style={{width:'14.2857%',minHeight:42,alignItems:'center',justifyContent:'center',borderRadius:18,opacity:disabled?0.35:1,
           backgroundColor:selected===d?c.accent:d===today?c.sage:'transparent'}}>
         <T kind="small" bold={selected===d||d===today} color={selected===d?c.onAccent:d.startsWith(month)?c.ink:c.muted}>{Number(d.slice(-2))}</T>
       </Pressable>;
     })}</View>
     <Line wrap><Btn compact label="Bugün" on={()=>choose(today)}/>
       {optional&&!!value&&<Btn compact label="Tarihi kaldır" on={()=>choose('')}/>}
       <Btn compact label="Kapat" on={()=>open('')}/>
     </Line>
   </View>}
 </View>;
}
