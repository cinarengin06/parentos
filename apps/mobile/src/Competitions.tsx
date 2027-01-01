import {Wordmark} from './Wordmark';
import {CalendarField} from './CalendarField';
import {ensureAiConsent} from './aiConsent';
import React,{useEffect,useRef,useState} from 'react';
import {Linking,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {supabase} from './supabase';
import {Btn,Box,Field,Line,State,T} from './Design';
import {readOriginal,canReadNotice,type InputMode} from './readNotice';
import {requestGemini,supportsCloud} from './cloud';
import {redactNotice} from '../../../packages/contracts/gemini';
import type {Selection} from '../../../packages/contracts/semantic';
import {asISO} from '../../../packages/contracts/inbox';
import {dayLabel} from '../../../packages/contracts/calendar';
import type {Student} from './school';

type Kind='Başvuru'|'Yarışma'|'Sonuç'|'Hazırlık'|'Kural';
type Item={id:string;kind:Kind;title:string;date:string;evidence:string;done:boolean;calendar:boolean;linked?:boolean};
type Finding={kind:Kind;title:string;date:string|null;evidence:string;url:string};
type Tracking={enabled:boolean;checkedAt?:string;error?:string|null;summary?:string;ambiguous?:boolean;needsReview?:boolean;sources?:{url:string;title:string}[];findings?:Finding[]};
type Track={tracking?:Tracking;title:string;season:string;event:string;child:string;team:string;source:string;resultUrl:string;result:'Bekleniyor'|'Açıklandı';resultNote:string;items:Item[]};
type Record={id:string;data:Track;revision:number};
const kinds:Kind[]=['Başvuru','Yarışma','Sonuç','Hazırlık','Kural'];
const blank=(child:string):Record=>({id:Crypto.randomUUID(),revision:0,data:{title:'',season:'',event:'',child,team:'',source:'',resultUrl:'',result:'Bekleniyor',resultNote:'',items:[]}});
function http(value:string){try{const u=new URL(value);return u.protocol==='https:'||u.protocol==='http:'}catch{return false}}
export function Competitions({familyId,profiles,initial,demo,addToCalendar}:{familyId?:string;profiles:Student[];initial:string|null;demo:boolean;addToCalendar:(items:Selection[])=>Promise<void>}){
 const [records,setRecords]=useState<Record[]>([]),[current,setCurrent]=useState<Record>(),[raw,setRaw]=useState(''),[error,fail]=useState(''),[status,message]=useState('');
 const [ready,setReady]=useState(demo),[busy,work]=useState(false),[dirty,changed]=useState(false),[conflict,setConflict]=useState(false);
 const [discard,confirmDiscard]=useState(false),[savedNote,setSavedNote]=useState('');
 const lock=useRef(false),live=useRef(true);
 const currentId=useRef<string|undefined>(undefined);
 const dirtyRef=useRef(false);
 currentId.current=current?.id;dirtyRef.current=dirty;
 useEffect(()=>{
  live.current=true;
  if(demo)return ()=>{live.current=false};
  if(!familyId){fail('Aile bilgisi bulunamadı.');return}
  async function load(){
   const {data,error}=await supabase.from('competition_tracks').select('id,data,revision').eq('family_id',familyId!);
   if(!live.current)return;
   if(error){fail('Yarışmalar yüklenemedi.');return}
   setRecords(data as Record[]);setReady(true);
   if(currentId.current){
    if(dirtyRef.current){setConflict(true)}
    else setCurrent(previous=>previous?.revision===0?previous:data.find(r=>r.id===currentId.current) as Record|undefined);
   }
  }
  void load();
  const channel=supabase.channel('competitions-'+familyId).on('postgres_changes',{event:'*',schema:'public',table:'competition_tracks',filter:'family_id=eq.'+familyId},()=>void load()).subscribe();
  return ()=>{live.current=false;void supabase.removeChannel(channel)};
 },[familyId,demo]);
 function patch(p:Partial<Track>){
  setSavedNote('');
  const identity=p.title!==undefined||p.season!==undefined||p.event!==undefined;
  setCurrent(r=>r?{...r,data:{...r.data,...p,...(identity&&r.data.tracking?{tracking:{enabled:false,sources:[],findings:[]}}:{})}}:r);
  changed(true);
 }
 function itemPatch(id:string,p:Partial<Item>){if(current)patch({items:current.data.items.map(i=>i.id===id?{...i,...p}:i)})}
 async function run(fn:()=>Promise<void>){
  if(lock.current)return;lock.current=true;work(true);fail('');
  try{await fn()}catch(e){if(live.current)fail(e instanceof Error?e.message:'İşlem tamamlanamadı.')}
  finally{lock.current=false;if(live.current){work(false);message('')}}
 }
 async function persist(record=current){
  if(!record)return;
  if(!record.data.title.trim()||!profiles.some(p=>p.id===record.data.child))throw Error('Yarışma adını ve öğrenciyi seç.');
  if(record.data.items.some(i=>!i.title.trim()||(i.date&&!asISO(i.date))))throw Error('Başlıkları ve tarihleri kontrol et.');
  const next={...record,revision:record.revision+1};
  if(!demo){
   if(!familyId)throw Error('Aile bilgisi bulunamadı.');
   const payload={data:record.data,revision:next.revision,updated_at:new Date().toISOString()};
   const response=record.revision?
    await supabase.from('competition_tracks').update(payload).eq('id',record.id).eq('family_id',familyId).eq('revision',record.revision).select('id'):
    await supabase.from('competition_tracks').insert({...payload,id:record.id,family_id:familyId}).select('id');
   if(response.error||!response.data?.length)throw Error('Kaydedilemedi. Başka bir veli değiştirmiş olabilir. Listeye dönüp güncel kaydı aç.');
  }
  if(live.current){setCurrent(next);setRecords(list=>[next,...list.filter(r=>r.id!==next.id)]);changed(false);setConflict(false);setSavedNote('Takip kaydedildi.');}
  return next;
 }
 async function findAndFollow(){
  message('Resmî kaynaklar bulunuyor, sezon ve etkinlik kontrol ediliyor…');
  if(!current?.data.season.trim()||!current?.data.event.trim())throw Error('Doğru sonuçları bulmak için sezon ve etkinlik / kategori bilgisini gir.');
  if(demo)throw Error('Otomatik kaynak takibi için aile hesabınla giriş yap.');
  await ensureAiConsent();
  const saved=await persist();if(!saved)return;
  const {data,error}=await supabase.functions.invoke('competition-watch',{body:{track:saved.id}});
  if(error){
   const code=error.context?.status;
   throw Error(code===429?'Kaynak araması 15 dakikada bir yenilenebilir.':'Kaynaklar doğrulanamadı. Yarışma kaydedildi. Adını, sezonu ve etkinliği netleştirip tekrar deneyebilirsin.');
  }
  if(!data?.record)throw Error('Kaynak bilgisi alınamadı.');
  const next=data.record as Record;
  setCurrent(next);setRecords(list=>[next,...list.filter(r=>r.id!==next.id)]);changed(false);setConflict(false);
  setSavedNote(next.data.tracking?.ambiguous?'Birden fazla olası eşleşme var. Etkinlik bilgisini netleştir.':'Resmî kaynaklar bulundu. Otomatik takip açık.');
 }
 async function extract(text=raw){
  if(!current||!text.trim())return;
  message('Rehberden tarihler ve hazırlıklar çıkarılıyor…');
  if(!supportsCloud)throw Error('Bu sürümde rehberi elle düzenleyebilirsin.');
  const result=await requestGemini(redactNotice(text,profiles.map(p=>p.display_name)),demo,'competition');
  if(!Array.isArray(result?.lines)||!result.lines.length)throw Error('Rehberde kayıt bulunamadı. Elle ekleyebilirsin.');
  const items:Item[]=result.lines.map((line:unknown)=>{
   if(typeof line!=='string')throw Error('Analiz okunamadı.');
   const [date,kind,title,evidence,...rest]=line.split('|').map(s=>s.trim());
   if(rest.length||!kinds.includes(kind as Kind)||!title)throw Error('Analiz biçimi okunamadı. Rehberi daha küçük parçalara ayır.');
   return {id:Crypto.randomUUID(),kind:kind as Kind,title:title.slice(0,180),date:date?dayLabel(date):'',evidence:evidence||'',done:false,calendar:false};
  });
  const existing=current.data.items;
  if(existing.length+items.length>80)throw Error('Bir takipte en fazla 80 kayıt tutabilirsin.');
  patch({items:[...existing,...items.filter(i=>!existing.some(e=>e.kind===i.kind&&e.date===i.date&&e.title===i.title))]});
  setRaw('');
 }
 async function read(mode:InputMode){
  message('Rehber cihazda okunuyor…');
  const original=await readOriginal(mode,message);
  try{if(original){setRaw(original.text);await extract(original.text);}}finally{original?.release?.();}
 }
 const back=()=>{if(dirty){confirmDiscard(true);return}setCurrent(undefined);setRaw('');fail('');setConflict(false)};
 if(!ready&&!error)return <State busy text="Yarışmalar yükleniyor…"/>;
 if(!current)return <>
  <T kind="section">Katıldığımız yarışmalar</T>
  <Btn primary icon="add" label="Yarışma ekle" disabled={busy} on={()=>{setCurrent(blank(initial||profiles[0]?.id||''));changed(false);fail('')}}/>
  {!records.length&&<State text="Yarışma rehberini ekle, tarihleri ve hazırlıkları birlikte takip edin."/>}
  {!!error&&<State error text={error}/>}
  {records.map(r=><Box key={r.id}><T bold>{r.data.title}</T><T kind="small">{[profiles.find(p=>p.id===r.data.child)?.display_name,r.data.team,r.data.season,r.data.event].filter(Boolean).join(' · ')}</T>
    <T kind="small">Sonuç · {r.data.result}</T>
    <Btn label="Takip sayfasını aç" on={()=>{setCurrent(r);changed(false);fail('')}}/></Box>)}
 </>;
 const t=current.data;
 const selected=t.items.filter(i=>i.calendar&&!i.linked&&!i.done&&asISO(i.date));
 return <View style={{gap:12}}>
  <Btn compact label="Geri" disabled={busy} on={back}/>
  <T kind="section">{t.title||'Yeni yarışma'}</T>
  {discard&&<Box><T>Kaydedilmemiş değişiklikler var.</T><Btn label="Düzenlemeye devam et" on={()=>confirmDiscard(false)}/><Btn label="Değişiklikleri bırak" on={()=>{confirmDiscard(false);changed(false);setCurrent(undefined);setRaw('');setConflict(false)}}/></Box>}
  {conflict&&<State text="Bu kayıt güncellenmiş olabilir. Kaydederken sürüm kontrolü yapılacak."/>}
  <Field editable={!busy} label="Yarışma adı" maxLength={120} value={t.title} onChangeText={title=>patch({title})}/>
  <Field editable={!busy} label="Sezon" maxLength={50} placeholder="2026–2027" value={t.season} onChangeText={season=>patch({season})}/>
  <Field editable={!busy} label="Katılacağımız etkinlik / kategori" maxLength={120} value={t.event} onChangeText={event=>patch({event})}/>
  {!profiles.length&&<State text="Üyeler bölümünden bir öğrenci ekle."/>}
  <Line wrap>{profiles.map(p=><Btn key={p.id} label={p.display_name} selected={p.id===t.child} disabled={t.items.some(i=>i.linked)} on={()=>patch({child:p.id})}/>)}</Line>
  <Line wrap>{[...new Set(records.map(r=>r.data.team).filter(Boolean))].map(team=><Btn key={team} label={team} selected={t.team===team} disabled={busy} on={()=>patch({team})}/>)}</Line>
  <Field editable={!busy} label="Takım adı · isteğe bağlı"  maxLength={80} value={t.team} onChangeText={team=>patch({team})}/>
  <T kind="small">Sezon ve etkinliği gir. <Wordmark/> resmî kaynakları bulup takip etsin.</T>
  <Btn icon="search-outline" label={t.tracking?.enabled?'Kaynakları yenile':'Kaynakları bul ve takip et'} disabled={busy||!t.title.trim()||!t.season.trim()||!t.event.trim()} on={()=>void run(findAndFollow)}/>
  {(t.tracking?.sources||[]).map(source=><Btn key={source.url} compact label={source.title} icon="open-outline" on={()=>void Linking.openURL(source.url).catch(()=>fail('Kaynak açılamadı.'))}/>)}
  {t.tracking?.checkedAt&&<T kind="tiny">Son kontrol · {new Date(t.tracking.checkedAt).toLocaleString('tr-TR')}</T>}
  {!!t.tracking?.error&&<State text={t.tracking.error}/>}
  {!!t.tracking?.summary&&<T kind="small">{t.tracking.summary}</T>}
  {t.tracking?.ambiguous&&<State text="Sezon veya etkinlik kesin eşleştirilemedi. Bilgileri netleştir."/>}
  {!!t.tracking?.findings?.length&&<Box>
    <T bold>Kaynakta bulunan bilgiler</T>
    {t.tracking.findings.map((f,i)=><View key={i} style={{gap:4}}><T kind="small">{f.kind} · {f.title}{f.date?' · '+dayLabel(f.date):''}</T><T kind="tiny">{f.evidence}</T></View>)}
    <Btn label="İncelenecek kayıtlara al" disabled={busy} on={()=>{
      const found=t.tracking?.findings||[];
      const additions=found.filter(f=>!t.items.some(i=>i.kind===f.kind&&i.title===f.title&&i.date===(f.date?dayLabel(f.date):''))).map(f=>({id:Crypto.randomUUID(),kind:f.kind,title:f.title,date:f.date?dayLabel(f.date):'',evidence:f.evidence,done:false,calendar:false}));
      if(t.items.length+additions.length>80){fail('Bir takipte en fazla 80 kayıt olabilir.');return}
      patch({items:[...t.items,...additions],tracking:{...t.tracking!,needsReview:false}});
    }}/>
  </Box>}
  {canReadNotice()&&<Line wrap>{(['camera','gallery','file'] as const).map((mode,i)=><Btn key={mode} label={['Kamera','Galeri','Dosya seç'][i]} disabled={busy} on={()=>void run(()=>read(mode))}/>)}</Line>}
  <T kind="small">İstersen elindeki özel rehberi de ekleyebilirsin.</T>
  <Field editable={!busy} multiline maxLength={20000} label="Rehber metni" value={raw} onChangeText={setRaw}/>
  <Btn label="Rehberi analiz et" icon="sparkles-outline" disabled={busy||!raw.trim()} on={()=>void run(()=>extract())}/>
  <T kind="tiny">Rehber metni kişisel adlar maskelenerek Gemini’ye gönderilir. Sonuçları onaylamadan takvime eklenmez.</T>
  {!!status&&<State busy text={status}/>}
  {t.items.some(i=>i.kind==='Sonuç')?null:<State text="Sonuç açıklama tarihi henüz belirtilmedi."/>}
  <T kind="section">Tarihler ve hazırlıklar</T>
  {t.items.map(i=><Box key={i.id}>
    <Line wrap>{kinds.map(kind=><Btn key={kind} compact label={kind} selected={kind===i.kind} disabled={i.linked} on={()=>itemPatch(i.id,{kind})}/>)}</Line>
    <Field editable={!busy&&!i.linked} label="Başlık" value={i.title} maxLength={180} onChangeText={title=>itemPatch(i.id,{title})}/>
    <CalendarField editable={!busy&&!i.linked} label="Tarih · bilinmiyorsa boş" value={i.date} onChangeText={date=>itemPatch(i.id,{date})}/>
    {!!i.evidence&&<T kind="tiny">Rehberden · {i.evidence}</T>}
    <Line wrap>
      {i.kind==='Hazırlık'&&<Btn icon={i.done?'checkmark-circle':'ellipse-outline'} label={i.done?'Hazır':'Hazır değil'} on={()=>itemPatch(i.id,{done:!i.done})}/>}
      {i.kind!=='Kural'&&<Btn label={i.linked?'Takvimde':i.calendar?'Seçili':'Takvime seç'} selected={i.calendar} disabled={i.linked||!asISO(i.date)||i.done} on={()=>itemPatch(i.id,{calendar:!i.calendar})}/>}
      <Btn compact label="Kaldır" disabled={i.linked} on={()=>patch({items:t.items.filter(x=>x.id!==i.id)})}/>
    </Line>
  </Box>)}
  <Btn label="Hazırlık ekle" icon="add" on={()=>patch({items:[...t.items,{id:Crypto.randomUUID(),kind:'Hazırlık',title:'',date:'',evidence:'',done:false,calendar:false}]})}/>
  {t.items.some(i=>i.linked)&&<T kind="tiny">Takvime eklenen kayıtları Takvim bölümünden düzenleyebilirsin. Buradaki hazırlık işareti takvim kaydının durumunu değiştirmez.</T>}
  <T kind="section">Sonuç takibi</T>
  <Line>{(['Bekleniyor','Açıklandı'] as const).map(result=><Btn key={result} label={result} selected={result===t.result} disabled={busy} on={()=>patch({result})}/>)}</Line>
  <Field editable={!busy} label="Sonuç notu" multiline maxLength={1000} value={t.resultNote} onChangeText={resultNote=>patch({resultNote})}/>
  <T kind="tiny">Takip açıldığında resmî kaynaklar yaklaşık 12 saatte bir kontrol edilir. Sonuç duyurusunu kaynaktan doğrulayıp Açıklandı olarak onaylayabilirsin.</T>
  {!!error&&<State error text={error}/>}
  {!!savedNote&&<State text={savedNote}/>}
  <Btn primary label={t.tracking?.enabled?"Değişiklikleri kaydet":"Kaydet ve takip et"} disabled={busy} on={()=>void run(async()=>{if(t.tracking?.enabled)await persist();else await findAndFollow()})}/>
  {!!selected.length&&<Btn label={'Takvime ekle · '+selected.length} disabled={busy} on={()=>void run(async()=>{
    if(selected.length>24)throw Error('Bir defada en fazla 24 kayıt seç.');
    const saved=await persist();if(!saved)return;
    await addToCalendar(selected.map(i=>({
      title:(t.title+' · '+i.title).slice(0,180),date:asISO(i.date),child_id:t.child,category:i.kind==='Hazırlık'?'Malzeme':i.kind==='Yarışma'?'Etkinlik':i.kind==='Başvuru'?'Hatırlatma':'Genel bilgilendirme',
      description:[t.team,t.season,t.event,i.evidence].filter(Boolean).join(' · ').slice(0,480),sourceKey:'competition:'+current.id+':'+i.id,
    })));
    const ids=new Set(selected.map(i=>i.id));
    await persist({...saved,data:{...saved.data,items:saved.data.items.map(i=>ids.has(i.id)?{...i,linked:true,calendar:false}:i)}});

  })}/>}
 </View>;
}
