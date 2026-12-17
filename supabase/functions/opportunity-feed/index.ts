import {guides} from './guides.ts';
import {XMLParser} from 'fast-xml-parser';
const headers={'Content-Type':'application/json','Cache-Control':'public, max-age=1800','Access-Control-Allow-Origin':'*'};
let cache:{updated:string;items:unknown[]}|undefined;
let until=0;
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:{...headers,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'}});
 if(!['GET','POST'].includes(req.method))return new Response('{}',{status:405,headers});
 try{
  if(!cache||Date.now()>until){
   const response=await fetch('https://www.tubitak.gov.tr/rss.xml',{signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error();
   const xml=await response.text();
   if(xml.length>2000000)throw Error();
   const parser=new XMLParser({ignoreAttributes:true,processEntities:false});
   const raw=parser.parse(xml)?.rss?.channel?.item;
   const entries=Array.isArray(raw)?raw:raw?[raw]:[];
   const clean=(v:unknown)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/\s+/g,' ').trim():'';
   const items=entries.flatMap((item:Record<string,unknown>)=>{
    const title=clean(item.title).slice(0,180),text=clean(item.description);
    let url:URL;try{url=new URL(String(item.link))}catch{return []}
    if(url.protocol!=='https:'||!['tubitak.gov.tr','www.tubitak.gov.tr'].includes(url.hostname))return [];
    if(!/öğrenci|yarışma|ortaokul|ilkokul|lise|bilim şenliği|atölye|burs/i.test(title+' '+text))return [];
    const stamp=Date.parse(String(item.pubDate));
    if(!Number.isFinite(stamp)||stamp<Date.now()-90*86400000)return [];
    const cities=['İstanbul','Ankara','İzmir','Bursa','Antalya','Konya','Eskişehir','Kocaeli','Gaziantep','Samsun','Trabzon','Adana','Kayseri','Diyarbakır','Erzurum'];
    const foundCities=cities.filter(city=>new RegExp('\\b'+city+'\\b','i').test(title));
    const ages=(title+' '+text).match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s*yaş/i);
    const topic=/yarışma/i.test(title)?'Yarışma':/teknoloji|robot|kodlama/i.test(title)?'Teknoloji':'Bilim';
    const levels=[/ilkokul/i.test(text+' '+title)?[1,4]:null,/ortaokul/i.test(text+' '+title)?[5,8]:null,/lise/i.test(text+' '+title)?[9,12]:null].filter((v):v is number[]=>v!==null);
    const audience=levels.length?[Math.min(...levels.map(v=>v[0])),Math.max(...levels.map(v=>v[1]))]:[null,null];
    return [{title,url:url.href,note:text.slice(0,240),topic,min:audience[0],max:audience[1],until:null,published:new Date(stamp).toISOString().slice(0,10),city:foundCities.length===1?foundCities[0]:null,minAge:ages?Number(ages[1]):null,maxAge:ages?Number(ages[2]):null}];
   }).slice(0,30);
   cache={updated:new Date().toISOString(),items:[...guides,...items]};until=Date.now()+1800000;
  }
  return new Response(JSON.stringify(cache),{headers});
 }catch{return new Response(JSON.stringify({updated:new Date().toISOString(),partial:true,items:guides}),{headers:{...headers,'Cache-Control':'no-store'}})}
});
