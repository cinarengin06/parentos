import React,{useState} from 'react';
import {Linking} from 'react-native';
import {radar} from '../../../packages/contracts/radar';
import {dayLabel} from '../../../packages/contracts/calendar';
import {Box,Btn,Line,State,T} from './Design';
export function Radar({today,grade,add}:{today:string;grade?:number;add:(title:string,date:string|null)=>void}){
 const [topic,pick]=useState(''),[error,fail]=useState(false);
 const results=radar(today,grade,topic);
 return <>
   <T>{grade?grade+'. sınıf · ':''}Başvuru ve kontenjan bilgilerini kurumun sitesinden doğrula.</T>
   <Line wrap>{['','Bilim','Yarışma','Teknoloji'].map(t=><Btn key={t} compact selected={t===topic} label={t||'Tümü'} on={()=>pick(t)}/>)}</Line>
   {error&&<State error text="Kaynak açılamadı."/>}
   {!results.length&&<State text="Bu seçim için güncel fırsat yok."/>}
   {results.map(o=><Box key={o.url}>
     <T kind="small" bold>{o.until?'Son başvuru · '+dayLabel(o.until):'Kurum rehberi · '+o.topic}</T>
     <T kind="section">{o.title}</T><T>{o.note}</T>
     <Btn label="Resmî kaynağı aç" icon="open-outline" on={()=>{fail(false);Linking.openURL(o.url).catch(()=>fail(true))}}/>
     <Btn primary label="Hatırlatma hazırla" on={()=>add(o.title+' · Başvuruyu kontrol et',o.until)}/>
   </Box>)}
 </>;
}
