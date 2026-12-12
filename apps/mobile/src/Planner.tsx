import React,{useState,useEffect,useRef} from 'react';
import {Text,TextInput,View,Pressable,StyleSheet,ActivityIndicator,AppState} from 'react-native';
import {asISO,suggest,dailySummary,categories,type Draft} from '../../../packages/contracts/inbox';

import {readNotice,NoticeError} from './readNotice';
export type Entry={id:string;sanitized_text:string;due_date:string|null;category:string;status:string};
export type Store={
  list:()=>Promise<Entry[]>;
  save:(items:{title:string;category:string;date:string|null}[])=>Promise<number>;
  change:(id:string,state:string)=>Promise<void>;
};
const example='17 Aralık 2026 matematik yazılısı.\n18 Aralık 2026 tarihine kadar izin formunu imzalayın.\n19 Aralık 2026 için renkli karton getirin.\n21 Aralık 2026 müze gezisi.';
function Button({text,tap,light=false,off=false}:{text:string;tap:()=>void;light?:boolean;off?:boolean}){
  return <Pressable accessibilityRole="button" disabled={off} onPress={tap} style={[s.button,light&&s.light,off&&{opacity:0.5}]}><Text style={{color:light?'#185348':'white',fontWeight:'700',fontSize:15}}>{text}</Text></Pressable>
}
export function Planner({store,demo=false}:{store:Store;demo?:boolean}){
  const [raw,write]=useState(''),[drafts,edit]=useState<Draft[]>([]),[rows,show]=useState<Entry[]>([]);
  const [mode,go]=useState<'home'|'new'|'review'>('home');
  const [busy,lock]=useState(false),[message,say]=useState(''),[done,filter]=useState(false);
  const [examsOnly,selectExams]=useState(false);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const interval=setInterval(()=>setNow(Date.now()),60000);
    const listener=AppState.addEventListener('change',state=>{if(state==='active')setNow(Date.now())});
    return ()=>{clearInterval(interval);listener.remove()};
  },[]);
  const working=useRef(false);
  async function importFile(){
    if(working.current)return;
    working.current=true;lock(true);say('');
    try{
      const text=await readNotice();
      if(text){write(old=>old?old+'\n'+text:text);say('Metin okundu. Özellikle tarih ve sayıları kontrol et.')}
    }catch(error){say(error instanceof NoticeError?error.message:'Dosya okunamadı. Metni yapıştırabilirsin.')}
    finally{working.current=false;lock(false)}
  }
  async function run(fn:()=>Promise<string>){
    if(working.current)return;
    working.current=true;lock(true);say('');
    try{const info=await fn();show(await store.list());say(info)}
    catch{say('Plan yenilenemedi. Bağlantını kontrol edip tekrar dene.')}
    finally{working.current=false;lock(false)}
  }
  const refresh=()=>run(async()=>'');
  useEffect(()=>{void refresh()},[store]);
  function reset(){write('');edit([]);go('home');say('')}
  function change(i:number,v:Partial<Draft>){edit(drafts.map((d,j)=>i===j?{...d,...v}:d))}
  const invalid=drafts.length===0||drafts.length>12||drafts.some(d=>!d.title.trim()||d.title.length>180||(!!d.warning&&!d.date.trim())||(d.date.trim()&&!asISO(d.date)));
  const visible=rows.filter(r=>(!examsOnly||r.category==='Sınav')&&(r.status==='completed')===done).sort((a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999'));
  const today=new Date(now+10800000).toISOString().slice(0,10);
  const summary=dailySummary(rows,today);
  return <View style={s.space}>
    {demo&&<Text style={s.note}>DENEME  ·  Veriler yalnızca bu ekranda tutulur. Gerçek çocuk bilgisi kullanma.</Text>}
    {mode==='home'?<>
      <Text style={s.heading}>Aile planı</Text>
      {!!rows.length&&<View style={s.card}>
        <Text style={s.label}>Bugünün özeti · {today.split('-').reverse().join('.')}</Text>
        <Text style={s.body}>Bugün {summary.today}  ·  Geciken {summary.overdue}  ·  Tarihsiz {summary.undated}</Text>
        {!!summary.exams&&<Text style={s.note}>7 gün içinde {summary.exams} sınav · İlk sınav: {summary.nextExam}</Text>}
        <Button light={!examsOnly} text={examsOnly?'Tüm kategorileri göster':'Yalnızca sınavlar'} tap={()=>selectExams(!examsOnly)}/>
      </View>}
      <View style={s.hero}>
        <Text style={s.white}>Okuldan mesaj mı geldi?</Text>
        <Text style={s.sub}>Duyuruyu yapıştır, tarihleri kontrol et ve yapılacakları planına ekle.</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{say('');go('new')}} style={[s.button,{backgroundColor:'#FCE0A9'}]}><Text style={s.label}>＋  Duyuru ekle</Text></Pressable>
      </View>
      <View style={s.line}>{[false,true].map(v=><Button key={String(v)} text={(v?'Bitenler':'Bekleyenler')+'  '+rows.filter(r=>(!examsOnly||r.category==='Sınav')&&(r.status==='completed')===v).length} light={v!==done} tap={()=>filter(v)}/>)}</View>
      {!busy&&!visible.length&&!message&&<Text style={s.body}>{examsOnly?'Bu listede sınav yok.':done?'Henüz tamamlanmış iş yok.':'Henüz planına eklediğin bir iş yok.'}</Text>}
      {visible.map(r=><View key={r.id} style={s.card}>
        <Text style={s.note}>{r.category}  ·  {r.due_date===today?'Bugün':r.due_date?r.due_date.split('-').reverse().join('.'):'Tarihsiz'}{!done&&r.due_date&&r.due_date<today?'  ·  Gecikti':''}</Text>
        <Text style={s.label}>{r.sanitized_text}</Text>
        <View style={s.line}><Button text={done?'Geri al':'Tamamla'} off={busy} tap={()=>run(async()=>{await store.change(r.id,done?'confirmed':'completed');return done?'Bekleyenlere taşındı.':'Tamamlandı.'})}/></View>
      </View>)}
      <Button light text="Planı yenile" off={busy} tap={refresh}/>
    </>:mode==='new'?<>
      <Text style={s.heading}>Duyuru ekle</Text>
      <Text style={s.body}>Mesaj cihazında işlenir. Yalnızca onayladığın satırlar {demo?'deneme planına eklenir.':'ailenle paylaşılır.'}</Text>
      <Button text="PDF veya görsel seç" off={busy} tap={importFile}/>
      <Text style={s.note}>En fazla 6 sayfa, 10 MB · PDF, PNG, JPEG</Text>
      <TextInput multiline editable={!busy} accessibilityLabel="Okul duyurusu" placeholder="WhatsApp mesajını veya okul duyurusunu yapıştır…" style={[s.input,{minHeight:155,textAlignVertical:'top'}]} value={raw} onChangeText={write}/>
      <Button light off={busy} text="Örnek duyuruyu kullan" tap={()=>write(example)}/>
      <Button text="Önerileri incele" off={busy||!raw.trim()} tap={()=>{const a=suggest(raw);if(a.length>12){say('12 satırdan fazla öneri var. Metni bölerek ekle.');return}if(!a.length){say('Bir görev veya etkinlik yaz.');return}edit(a);say('');go('review')}}/>
      <Button light off={busy} text="Vazgeç" tap={reset}/>
    </>:<>
      <Text style={s.heading}>Planını kontrol et</Text>
      <Text style={s.body}>İsimleri ve özel bilgileri sil. Yılı belirsiz tarihleri elle ekle. Tarih boş kalırsa görev tarihsiz kaydedilir.</Text>
      {drafts.map((d,i)=><View key={i} style={s.card}>
        <Text style={s.note}>ÖNERİ {i+1}  ·  {d.title.length}/180</Text>
        <TextInput multiline editable={!busy} accessibilityLabel={'Görev '+(i+1)} value={d.title} onChangeText={title=>change(i,{title})} style={s.input}/>
        <View style={s.line}>{categories.map(c=><Button key={c} light={d.category!==c} text={c} off={busy} tap={()=>change(i,{category:c})}/>)}</View>
        {!!d.warning&&!d.date.trim()&&<>
          <Text style={s.note}>{d.warning}</Text>
          <Button light text="Tarihsiz bırak" off={busy} tap={()=>change(i,{warning:''})}/>
        </>}
        <TextInput editable={!busy} accessibilityLabel={'Tarih '+(i+1)} value={d.date} placeholder="GG.AA.YYYY" style={s.input} onChangeText={date=>change(i,{date})}/>
        {!!d.date.trim()&&!asISO(d.date)&&<Text style={s.note}>Tarihi gün.ay.yıl biçiminde kontrol et.</Text>}
        <Button light text="İkinci bir görev oluştur" off={busy||drafts.length>=12} tap={()=>edit([...drafts.slice(0,i+1),{...d,date:''},...drafts.slice(i+1)])}/>
        <Button light text="Öneriyi çıkar"  off={busy} tap={()=>edit(drafts.filter((_,j)=>j!==i))}/>
      </View>)}
      {invalid&&<Text style={s.note}>1–12 öneri seç. Her görev 1–180 karakter olmalı. Tarihleri kontrol et.</Text>}
      <Button text="Onayla ve plana ekle" off={busy||invalid} tap={()=>run(async()=>{
        const count=await store.save(drafts.map(d=>({title:d.title.trim(),date:asISO(d.date),category:d.category})));
        reset();filter(false);selectExams(false);return count?count+' yeni kayıt eklendi.':'Bu kayıtlar zaten planında.';
      })}/>
      <Button light text="Duyuruya dön" off={busy} tap={()=>go('new')}/>
    </>}
    {busy&&<ActivityIndicator/>}{!!message&&<Text accessibilityRole="alert" style={s.note}>{message}</Text>}
  </View>
}
export function demoStore():Store{
 let rows:Entry[]=[];
 return {list:async()=>[...rows],save:async items=>{
   const before=rows.length;
   for(const d of items)if(!rows.some(r=>r.sanitized_text.toLowerCase()===d.title.toLowerCase()&&r.due_date===d.date))
     rows.push({id:String(rows.length),category:d.category,sanitized_text:d.title,due_date:d.date,status:'confirmed'});
   return rows.length-before;
 },change:async(id,status)=>{rows=rows.map(r=>r.id===id?{...r,status}:r)}}
}
const s=StyleSheet.create({
 space:{gap:15},line:{flexDirection:'row',flexWrap:'wrap',gap:7},heading:{fontWeight:'800',color:'#173E38',fontSize:30,letterSpacing:-1},
 hero:{padding:21,gap:15,borderRadius:24,backgroundColor:'#154D46'},white:{fontSize:21,fontWeight:'700',color:'#fff'},sub:{color:'#DCF1E9',fontSize:16,lineHeight:23},
 card:{backgroundColor:'#fff',borderRadius:20,padding:16,gap:12,borderWidth:1,borderColor:'#DEE7DC'},label:{color:'#163B35',fontWeight:'700',fontSize:17,lineHeight:24},
 body:{color:'#435D56',fontSize:16,lineHeight:23},note:{color:'#90451F',fontWeight:'600',fontSize:14,lineHeight:21},
 input:{borderWidth:1,borderColor:'#B0C7BF',color:'#153F35',borderRadius:13,padding:13,fontSize:16,backgroundColor:'white'},
 button:{alignItems:'center',justifyContent:'center',minHeight:45,paddingHorizontal:13,borderRadius:14,backgroundColor:'#196856'},light:{backgroundColor:'#E2EEE7'}
});
