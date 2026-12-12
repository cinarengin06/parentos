import {dayLabel,offset,preparation,reminderAt} from '../../../packages/contracts/calendar';
import {MonthView} from './MonthView';
import {cancelReminder,scheduleReminder,scheduled} from './reminders';
import React,{useState,useEffect,useRef} from 'react';
import {Text,TextInput,View,Pressable,StyleSheet,ActivityIndicator,AppState,Platform} from 'react-native';
import {asISO,suggest,dailySummary,categories,type Draft} from '../../../packages/contracts/inbox';

import {readNotice,NoticeError} from './readNotice';
export type Entry={id:string;sanitized_text:string;due_date:string|null;category:string;status:string};
export type Store={
  list:()=>Promise<Entry[]>;
  save:(items:{title:string;category:string;date:string|null}[])=>Promise<number>;
  change:(id:string,state:string)=>Promise<void>;
};
const example=(today:string)=>[ 'Matematik yazılısı', 'İzin formunu imzalayın', 'Renkli karton getirin', 'Müze gezisi' ].map((text,i)=>dayLabel(offset(today,[4,1,2,6][i]))+' '+text).join('\n');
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
  const [picked,selectDay]=useState('');
  const [preparing,setPreparing]=useState(false);
  const [alarms,setAlarms]=useState<string[]>([]);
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
    try{
      const info=await fn();
      const current=await store.list();show(current);say(info);
      if(!demo)try{
        const ids=await scheduled();
        await Promise.all(current.filter(r=>r.status==='completed'&&ids.includes(r.id)).map(r=>cancelReminder(r.id)));
        setAlarms(ids.filter(id=>!current.some(r=>r.id===id&&r.status==='completed')));
      }catch{say('Plan yüklendi. Hatırlatmaları kontrol edemedik.')}
    }
    catch{say('Plan yenilenemedi. Bağlantını kontrol edip tekrar dene.')}
    finally{working.current=false;lock(false)}
  }
  const refresh=()=>run(async()=>'');
  useEffect(()=>{void refresh()},[store]);
  function reset(){setPreparing(false);write('');edit([]);go('home');say('')}
  function change(i:number,v:Partial<Draft>){edit(drafts.map((d,j)=>i===j?{...d,...v}:d))}
  const invalid=drafts.length===0||drafts.length>12||drafts.some(d=>!d.title.trim()||d.title.length>180||(!!d.warning&&!d.date.trim())||(d.date.trim()&&!asISO(d.date)));
  const filtered=rows.filter(r=>(!examsOnly||r.category==='Sınav')&&(r.status==='completed')===done).sort((a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999'));
  const today=new Date(now+10800000).toISOString().slice(0,10);
  const visible=filtered.filter(r=>!picked||r.due_date===picked);
  async function toggleReminder(id:string,time:number){
    if(working.current)return;
    working.current=true;lock(true);
    try{
      if(alarms.includes(id)){
        if(!demo)await cancelReminder(id);
        setAlarms(a=>a.filter(v=>v!==id));say('Hatırlatma kaldırıldı.');
      }else if(demo||await scheduleReminder(id,time)){
        setAlarms(a=>[...a,id]);say(demo?'Bu bir önizleme. Telefon bildirimi gönderilmez.':'Bu cihazda hatırlatma kuruldu.');
      }else say('Bildirim iznini ve saati kontrol et.');
    }catch{say('Hatırlatma değiştirilemedi.')}finally{working.current=false;lock(false)}
  }
  const summary=dailySummary(rows,today);
  return <View style={s.space}>
    {demo&&<Text style={s.note}>DENEME  ·  Örnek veriler · Bildirim gönderilmez. Gerçek çocuk bilgisi kullanma.</Text>}
    {mode==='home'?<>
      <Text style={s.heading}>Aile planı</Text>
      <MonthView rows={filtered} today={today} picked={picked} select={selectDay}/>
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
      <View style={s.line}>{[false,true].map(v=><Button key={String(v)} text={(v?'Bitenler':'Bekleyenler')+'  '+rows.filter(r=>(!picked||r.due_date===picked)&&(!examsOnly||r.category==='Sınav')&&(r.status==='completed')===v).length} light={v!==done} tap={()=>filter(v)}/>)}</View>
      {!!picked&&<Text style={s.label}>{dayLabel(picked)}</Text>}
      {!busy&&!visible.length&&!message&&<Text style={s.body}>{picked?'Seçili günde bu filtreye uygun kayıt yok.':examsOnly?'Bu listede sınav yok.':done?'Henüz tamamlanmış iş yok.':'Henüz planına eklediğin bir iş yok.'}</Text>}
      {visible.map(r=>{
        const time=r.due_date?reminderAt(r.due_date,now):undefined;
        const alarm=time?new Date(time+10800000).toISOString():'';
        return <View key={r.id} style={s.card}>
        <Text style={s.note}>{r.category}  ·  {r.due_date===today?'Bugün':r.due_date?r.due_date.split('-').reverse().join('.'):'Tarihsiz'}{!done&&r.due_date&&r.due_date<today?'  ·  Gecikti':''}</Text>
        <Text style={s.label}>{r.sanitized_text}</Text>
        {!done&&r.category==='Sınav'&&r.due_date&&r.due_date>today&&<Button text="Çalışma planı öner" off={busy} tap={()=>{
          edit(preparation(r.sanitized_text,r.due_date!,today).map(d=>({...d,date:dayLabel(d.date)})));
          setPreparing(true);say('');go('review');
        }}/>}
        {!done&&!!time&&<>
          <Button light off={busy} text={alarms.includes(r.id)?'Hatırlatmayı kaldır':(demo?'Hatırlatmayı dene':'Hatırlat')+' · '+dayLabel(alarm.slice(0,10))+' '+alarm.slice(11,16)} tap={()=>toggleReminder(r.id,time)}/>
          {alarms.includes(r.id)&&<Text style={s.note}>{demo?'Önizleme · Bildirim gönderilmez':'Planlandı'} · {dayLabel(alarm.slice(0,10))} {alarm.slice(11,16)}</Text>}
        </>}
        <View style={s.line}><Button text={done?'Geri al':'Tamamla'} off={busy} tap={()=>run(async()=>{await store.change(r.id,done?'confirmed':'completed');return done?'Bekleyenlere taşındı.':'Tamamlandı.'})}/></View>
      </View>})}
      <Button light text="Planı yenile"  off={busy} tap={refresh}/>
    </>:mode==='new'?<>
      <Text style={s.heading}>Duyuru ekle</Text>
      <Text style={s.body}>Mesaj cihazında işlenir. Yalnızca onayladığın satırlar {demo?'deneme planına eklenir.':'ailenle paylaşılır.'}</Text>
      {Platform.OS!=='web'&&<><Button text="PDF veya görsel seç"  off={busy} tap={importFile}/>
      <Text style={s.note}>En fazla 6 sayfa, 10 MB · PDF, PNG, JPEG</Text></>}
      <TextInput multiline editable={!busy} accessibilityLabel="Okul duyurusu" placeholder="WhatsApp mesajını veya okul duyurusunu yapıştır…" style={[s.input,{minHeight:155,textAlignVertical:'top'}]} value={raw} onChangeText={write}/>
      <Button light off={busy} text="Örnek duyuruyu kullan" tap={()=>write(example(today))}/>
      <Button text="Önerileri incele" off={busy||!raw.trim()} tap={()=>{const a=suggest(raw);if(a.length>12){say('12 satırdan fazla öneri var. Metni bölerek ekle.');return}if(!a.length){say('Bir görev veya etkinlik yaz.');return}edit(a);say('');go('review')}}/>
      <Button light off={busy} text="Vazgeç" tap={reset}/>
    </>:<>
      <Text style={s.heading}>{preparing?'Sınava hazırlık':'Planını kontrol et'}</Text>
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
        reset();selectDay('');filter(false);selectExams(false);return count?count+' yeni kayıt eklendi.':'Bu kayıtlar zaten planında.';
      })}/>
      <Button light text={preparing?'Vazgeç':'Duyuruya dön'} off={busy} tap={()=>preparing?reset():go('new')}/>
    </>}
    {busy&&<ActivityIndicator/>}{!!message&&<Text accessibilityRole="alert" style={s.note}>{message}</Text>}
  </View>
}
export function demoStore():Store{
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10);
 let rows:Entry[]=[{id:'sample-exam',category:'Sınav',sanitized_text:'Matematik yazılısı',due_date:offset(today,4),status:'confirmed'},
 {id:'sample-kit',category:'Malzeme',sanitized_text:'Resim dersi için boya kalemleri',due_date:today,status:'confirmed'}];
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
