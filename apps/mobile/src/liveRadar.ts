import {useEffect,useState} from 'react';
import {supabase} from './supabase';
export type Opportunity={kind?:string;title:string;url:string;note:string;topic:string;min:number|null;max:number|null;until:string|null;published?:string;city:string|null;minAge?:number|null;maxAge?:number|null};
export function useRadar(grade?:number,topic='',city='',age=''){
 const [items,setItems]=useState<Opportunity[]>([]),[error,fail]=useState(false),[busy,work]=useState(true),[version,refresh]=useState(0);
 useEffect(()=>{
  let live=true;work(true);
  supabase.functions.invoke('opportunity-feed',{body:{}}).then(({data,error})=>{
   if(!live)return;
   if(error||!Array.isArray(data?.items)){fail(true);return}
   setItems(data.items.filter((o:Opportunity)=>typeof o.title==='string'&&typeof o.url==='string'));fail(false);
  }).catch(()=>{if(live)fail(true)}).finally(()=>{if(live)work(false)});
  return ()=>{live=false};
 },[version]);
 const numericAge=Number(age);
 return {busy,error,refresh:()=>refresh(v=>v+1),items:items.filter(o=>
   (!grade||o.min===null||grade>=o.min&&grade<=(o.max||12))&&
   (!topic||o.topic===topic)&&
   (!city.trim()||!o.city||o.city.toLocaleLowerCase('tr').includes(city.toLocaleLowerCase('tr')))&&
   (!numericAge||!o.minAge||numericAge>=o.minAge&&numericAge<=(o.maxAge||99))
 )};
}
