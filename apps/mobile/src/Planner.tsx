import {Growth,sampleJournal,type Journal} from './Growth';
import {familyWeek,dayLabel,offset,preparation,reminderAt,studyWeek,inWindow,groupName,type WindowName} from '../../../packages/contracts/calendar';
import {MonthView} from './MonthView';
import {cancelReminder,scheduleReminder,scheduled} from './reminders';
import React,{useState,useEffect,useRef} from 'react';
import {Text,TextInput,View,Pressable,StyleSheet,ActivityIndicator,AppState} from 'react-native';
import {reviseDeadline,asISO,suggest,dailySummary,categories,type Draft} from '../../../packages/contracts/inbox';

import {readNotice,NoticeError,canReadNotice} from './readNotice';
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
export function Planner({store,demo=false,journal}:{store:Store;demo?:boolean;journal?:Journal}){
  const [sample]=useState(()=>demo?sampleJournal():undefined);
  const [growth,switchTab]=useState(false);
  const source=journal||sample;
  return <View style={s.space}>
    {source&&<View style={s.tabs}>{['Plan','Gelişim'].map((tab,i)=>
      <Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:growth===!!i}}
        onPress={()=>switchTab(!!i)} style={[s.tab,growth===!!i&&s.selected]}>
        <Text style={[s.tabText,growth===!!i&&{color:'white'}]}>{tab}</Text>
      </Pressable>)}</View>}
    <View style={growth?{display:'none'}:undefined}><PlanContent store={store} demo={demo}/></View>
    {source&&<View style={!growth?{display:'none'}:undefined}><Growth journal={source} demo={demo}/></View>}
  </View>
}
function PlanContent({store,demo}:{store:Store;demo:boolean}){
  const [raw,write]=useState(''),[drafts,edit]=useState<Draft[]>([]),[rows,show]=useState<Entry[]>([]);
  const [mode,go]=useState<'home'|'new'|'review'|'weekly'>('home');
  const [loaded,setLoaded]=useState(false);
  const [busy,lock]=useState(false),[message,say]=useState(''),[done,filter]=useState(false);
  const [examsOnly,selectExams]=useState(false);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const interval=setInterval(()=>setNow(Date.now()),60000);
    const listener=AppState.addEventListener('change',state=>{if(state==='active')setNow(Date.now())});
    return ()=>{clearInterval(interval);listener.remove()};
  },[]);
  const [view,setView]=useState<WindowName>('Bugün');
  function navigate(next:WindowName){
    setView(next);selectDay('');filter(false);selectExams(false);say('');
  }
  const [picked,selectDay]=useState('');
  const [preparing,setPreparing]=useState(false);
  const [alarms,setAlarms]=useState<string[]>([]);
  const working=useRef(false);
  async function importFile(){
    if(working.current)return;
    working.current=true;lock(true);say('');
    try{
      const text=await readNotice(say);
      if(text){write(old=>old?old+'\n'+text:text);say('Metin okundu. Özellikle tarih ve sayıları kontrol et.')}
    }catch(error){say(error instanceof NoticeError?error.message:'Dosya okunamadı. Metni yapıştırabilirsin.')}
    finally{working.current=false;lock(false)}
  }
  async function run(fn:()=>Promise<string>){
    if(working.current)return;
    working.current=true;lock(true);say('');
    try{
      const info=await fn();
      const current=await store.list();show(current);setLoaded(true);say(info);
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
  function reset(){setWeeklyDraft(false);setPreparing(false);write('');edit([]);go('home');say('')}
  function change(i:number,v:Partial<Draft>){edit(drafts.map((d,j)=>i===j?{...d,...v}:d))}
  const invalid=drafts.length===0||drafts.length>12||drafts.some(d=>!d.title.trim()||d.title.length>180||(!!d.warning&&!d.date.trim())||(d.date.trim()&&!asISO(d.date)));
  const filtered=rows.filter(r=>(!examsOnly||r.category==='Sınav')&&(r.status==='completed')===done).sort((a,b)=>(a.due_date||'9999').localeCompare(b.due_date||'9999'));
  const today=new Date(now+10800000).toISOString().slice(0,10);
  const scope=(r:Entry)=>inWindow(r.due_date,today,view,picked);
  const visible=filtered.filter(scope);
  const report=familyWeek(rows,today);
  const [weeklyDraft,setWeeklyDraft]=useState(false);
  const week=studyWeek(rows,today,mode==='weekly'||weeklyDraft?report.next:today);
  function proposeWeek(){
    setWeeklyDraft(mode==="weekly");
    edit(week.items.map(d=>({...d,date:dayLabel(d.date)})));
    setPreparing(true);say('');go('review');
  }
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
      <View style={s.top}>
        <Text style={s.heading}>Aile planı</Text>
        <Button text="＋ Duyuru" off={busy} tap={()=>{say('');go('new')}}/>
      </View>
      <Button light text="Haftalık özet ve gelecek hafta" off={busy||!loaded} tap={()=>go('weekly')}/>
      <View style={s.tabs}>{(['Bugün','7 gün','Takvim'] as const).map(key=>
        <Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:view===key}} style={[s.tab,view===key&&s.selected]} onPress={()=>navigate(key)}>
          <Text style={[s.tabText,view===key&&{color:'white'}]}>{key}</Text>
        </Pressable>)}</View>
      {view==='Takvim'?<MonthView rows={filtered} today={today} picked={picked} select={selectDay}/>:<View style={s.hero}>
        <Text style={s.caption}>{view==='Bugün'?dayLabel(today):dayLabel(today)+' – '+dayLabel(offset(today,6))}</Text>
        <Text style={s.white}>{view==='Bugün'?(summary.today?'Bugün '+summary.today+' iş var':'Bugün için bekleyen iş yok'):(summary.exams?'Önümüzdeki 7 günde '+summary.exams+' sınav':'7 günlük aile planı')}</Text>
        {view==='Bugün'&&summary.overdue>0&&<Text style={s.sub}>{summary.overdue} işin tarihi geçmiş.</Text>}
        {!!summary.nextExam&&<Text style={s.sub}>En yakın sınav · {summary.nextExam}</Text>}
        {week.items.length>0&&<Pressable accessibilityRole="button" disabled={busy} onPress={proposeWeek} style={[s.button,{backgroundColor:'#FCE0A9'}]}>
          <Text style={s.label}>Haftalık çalışma planı öner</Text>
        </Pressable>}
        {week.examCount>0&&!week.items.length&&<Text style={s.sub}>Yaklaşan sınavların hazırlıkları plana eklendi.</Text>}
      </View>}
      {view!=='Bugün'&&<Button light={!examsOnly} text={examsOnly?'Tüm kategorileri göster':'Yalnızca sınavlar'} tap={()=>selectExams(!examsOnly)}/>}
      {view==='Bugün'&&summary.undated>0&&<Button light text={summary.undated+' tarihsiz iş · Tüm planı aç'} tap={()=>navigate('Takvim')}/>}
      {!!message&&<Text accessibilityRole="alert" style={s.note}>{message}</Text>}
      <View style={s.line}>{[false,true].map(v=><Button key={String(v)} text={(v?'Bitenler':'Bekleyenler')+'  '+rows.filter(r=>scope(r)&&(!examsOnly||r.category==='Sınav')&&(r.status==='completed')===v).length} light={v!==done} tap={()=>filter(v)}/>)}</View>
      {!!picked&&<Text style={s.label}>{dayLabel(picked)}</Text>}
      {!busy&&!visible.length&&!message&&<Text style={s.body}>{picked?'Seçili günde bu filtreye uygun kayıt yok.':examsOnly?'Bu listede sınav yok.':done?'Henüz tamamlanmış iş yok.':view==='Takvim'?'Henüz planına eklediğin bir iş yok.':'Bu aralıkta bekleyen bir iş yok.'}</Text>}
      {visible.map((r,index)=>{
        const time=r.due_date?reminderAt(r.due_date,now):undefined;
        const alarm=time?new Date(time+10800000).toISOString():'';
        const group=groupName(r.due_date,today);
        const first=index===0||groupName(visible[index-1].due_date,today)!==group;
        return <View key={r.id} style={{gap:8}}>
        {view!=='Takvim'&&first&&<Text style={s.section}>{done&&group==='Gecikenler'?'Önceki günler':group}</Text>}
        <View style={s.card}>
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
      </View></View>})}
      <Button light text="Planı yenile"  off={busy} tap={refresh}/>
    </>:mode==='weekly'?<>
      <Button light text="Plana dön" tap={()=>go('home')}/>
      <Text style={s.heading}>Haftalık özet</Text>
      {!demo&&<Text style={s.body}>Son yüklenen aile planına göre</Text>}
      {!!message&&<Text accessibilityRole="alert" style={s.note}>{message}</Text>}
      <View style={s.hero}>
        <Text style={s.caption}>Bu hafta · {dayLabel(report.monday)} – {dayLabel(offset(report.next,-1))}</Text>
        <Text style={s.white}>{report.total?report.total+' işten '+report.finished+' tanesi tamamlandı.':'Bu haftaya planlanmış iş yok.'}</Text>
        {report.overdue>0&&<Text style={s.sub}>Tüm planda tarihi geçmiş {report.overdue} açık iş var.</Text>}
        {report.undated>0&&<Text style={s.sub}>{report.undated} bekleyen işin tarihi yok.</Text>}
      </View>
      <Text style={s.section}>Gelecek hafta</Text>
      <Text style={s.body}>{dayLabel(report.next)} – {dayLabel(report.end)}</Text>
      <Text style={s.label}>{report.upcoming?report.upcoming+' bekleyen iş · '+report.exams+' sınav':'Bekleyen iş yok.'}</Text>
      {week.items.length>0&&<>
        <Text style={s.body}>Hazırlık için daha az iş olan günleri seçtik. İlk çalışma bu hafta başlayabilir.</Text>
        <Button text={'Çalışma önerilerini incele · '+week.items.length+' adım'} off={busy} tap={proposeWeek}/>
      </>}
      {report.days.map(({date,items})=><View style={s.card} key={date}>
        <Text style={s.note}>{['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'][new Date(date+'T00:00:00Z').getUTCDay()]} · {dayLabel(date)}</Text>
        {items.map(item=><Text key={item.id} style={s.label}>{item.category} · {item.sanitized_text}</Text>)}
        <Button light text="Günü aç" tap={()=>{navigate('Takvim');selectDay(date);go('home')}}/>
      </View>)}
      <Button light text="Özeti yenile" off={busy} tap={refresh}/>
    </>:mode==='new'?<>
      <Text style={s.heading}>Duyuru ekle</Text>
      <Text style={s.body}>Mesaj cihazında işlenir. Yalnızca onayladığın satırlar {demo?'deneme planına eklenir.':'ailenle paylaşılır.'}</Text>
      {canReadNotice()&&<><Button text="PDF veya görsel seç"  off={busy} tap={importFile}/>
      <Text style={s.note}>En fazla 6 sayfa, 10 MB · PDF, PNG, JPEG</Text></>}
      <TextInput multiline editable={!busy} accessibilityLabel="Okul duyurusu" placeholder="WhatsApp mesajını veya okul duyurusunu yapıştır…" style={[s.input,{minHeight:155,textAlignVertical:'top'}]} value={raw} onChangeText={write}/>
      <Button light off={busy} text="Örnek duyuruyu kullan" tap={()=>write(example(today))}/>
      <Button text="Önerileri incele" off={busy||!raw.trim()} tap={()=>{const a=suggest(raw);if(a.length>12){say('12 satırdan fazla öneri var. Metni bölerek ekle.');return}if(!a.length){say('Bir görev veya etkinlik yaz.');return}edit(a);say('');go('review')}}/>
      <Button light off={busy} text="Vazgeç" tap={reset}/>
    </>:<>
      <Text style={s.heading}>{preparing?'Sınava hazırlık':'Planını kontrol et'}</Text>
      <Text style={s.body}>{preparing?'Önerileri incele. Tarihleri değiştirebilir veya istemediğin adımları çıkarabilirsin.':'İsimleri ve özel bilgileri sil. Yılı belirsiz tarihleri kontrol et.'}</Text>
      {preparing&&week.deferred>0&&<Text style={s.note}>Tek seferde 12 görev eklenebilir. Kalan sınavlar için kaydettikten sonra tekrar plan iste.</Text>}
      {drafts.map((d,i)=><View key={i} style={s.card}>
        <Text style={s.note}>ÖNERİ {i+1}  ·  {d.title.length}/180</Text>
        <TextInput multiline editable={!busy} accessibilityLabel={'Görev '+(i+1)} value={d.title} onChangeText={title=>change(i,{title})} style={s.input}/>
        {!preparing&&<View style={s.line}>{categories.map(c=><Button key={c} light={d.category!==c} text={c} off={busy} tap={()=>change(i,{category:c})}/>)}</View>}
        {!!d.warning&&!d.date.trim()&&<>
          <Text style={s.note}>{d.warning}</Text>
          <Button light text="Tarihsiz bırak" off={busy} tap={()=>change(i,{warning:''})}/>
        </>}
        <TextInput editable={!busy} accessibilityLabel={'Tarih '+(i+1)} value={d.date} placeholder="GG.AA.YYYY" style={s.input} onChangeText={date=>change(i,preparing?{date}:reviseDeadline(d,date))}/>
        {!!d.date.trim()&&!asISO(d.date)&&<Text style={s.note}>Tarihi gün.ay.yıl biçiminde kontrol et.</Text>}
        {!preparing&&<Button light text="İkinci bir görev oluştur" off={busy||drafts.length>=12} tap={()=>edit([...drafts.slice(0,i+1),{...d,date:''},...drafts.slice(i+1)])}/>}
        <Button light text="Öneriyi çıkar"  off={busy} tap={()=>edit(drafts.filter((_,j)=>j!==i))}/>
      </View>)}
      {invalid&&<Text style={s.note}>1–12 öneri seç. Her görev 1–180 karakter olmalı. Tarihleri kontrol et.</Text>}
      <Button text="Onayla ve plana ekle" off={busy||invalid} tap={()=>run(async()=>{
        const count=await store.save(drafts.map(d=>({title:d.title.trim(),date:asISO(d.date),category:d.category})));
        reset();navigate('Takvim');return count?count+' yeni kayıt eklendi.':'Bu kayıtlar zaten planında.';
      })}/>
      <Button light text={preparing?'Vazgeç':'Duyuruya dön'} off={busy} tap={()=>{if(!preparing)return go('new');reset();if(weeklyDraft)go('weekly')}}/>
    </>}
    {busy&&<ActivityIndicator/>}{mode!=='home'&&!!message&&<Text accessibilityRole="alert" style={s.note}>{message}</Text>}
  </View>
}
export function demoStore():Store{
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10);
 let rows:Entry[]=[{id:'sample-next',category:'İzin',sanitized_text:'Atölye katılım formunu teslim et',due_date:familyWeek([],today).next,status:'confirmed'},
 {id:'sample-exam',category:'Sınav',sanitized_text:'Matematik yazılısı',due_date:offset(today,4),status:'confirmed'},
 {id:'sample-fen',category:'Sınav',sanitized_text:'Fen bilimleri sınavı',due_date:offset(today,6),status:'confirmed'},
 {id:'sample-permission',category:'İzin',sanitized_text:'Müze gezisi için izin formunu imzala',due_date:offset(today,1),status:'confirmed'},
 {id:'sample-kit',category:'Malzeme',sanitized_text:'Resim dersi için boya kalemleri',due_date:today,status:'confirmed'}];
 return {list:async()=>[...rows],save:async items=>{
   const before=rows.length;
   for(const d of items)if(!rows.some(r=>r.sanitized_text.toLowerCase()===d.title.toLowerCase()&&r.due_date===d.date))
     rows.push({id:String(rows.length),category:d.category,sanitized_text:d.title,due_date:d.date,status:'confirmed'});
   return rows.length-before;
 },change:async(id,status)=>{rows=rows.map(r=>r.id===id?{...r,status}:r)}}
}
const s=StyleSheet.create({
 top:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8},
 tabs:{flexDirection:'row',padding:4,borderRadius:16,backgroundColor:'#E4EDE5'},
 tab:{flex:1,minHeight:44,borderRadius:13,alignItems:'center',justifyContent:'center'},selected:{backgroundColor:'#196856'},
 tabText:{color:'#295B4F',fontSize:15,fontWeight:'700'},caption:{color:'#FFE0AE',fontWeight:'600',fontSize:14},
 section:{fontSize:18,fontWeight:'700',color:'#1C4B41',paddingTop:4},
 space:{gap:15},line:{flexDirection:'row',flexWrap:'wrap',gap:7},heading:{fontWeight:'800',color:'#173E38',fontSize:30,letterSpacing:-1},
 hero:{padding:21,gap:15,borderRadius:24,backgroundColor:'#154D46'},white:{fontSize:21,fontWeight:'700',color:'#fff'},sub:{color:'#DCF1E9',fontSize:16,lineHeight:23},
 card:{backgroundColor:'#fff',borderRadius:20,padding:16,gap:12,borderWidth:1,borderColor:'#DEE7DC'},label:{color:'#163B35',fontWeight:'700',fontSize:17,lineHeight:24},
 body:{color:'#435D56',fontSize:16,lineHeight:23},note:{color:'#90451F',fontWeight:'600',fontSize:14,lineHeight:21},
 input:{borderWidth:1,borderColor:'#B0C7BF',color:'#153F35',borderRadius:13,padding:13,fontSize:16,backgroundColor:'white'},
 button:{alignItems:'center',justifyContent:'center',minHeight:45,paddingHorizontal:13,borderRadius:14,backgroundColor:'#196856'},light:{backgroundColor:'#E2EEE7'}
});
