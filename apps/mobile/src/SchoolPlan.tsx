import {CalendarField} from './CalendarField';
import React, {useEffect,useState} from 'react';
import {Glyph} from './Glyph';
import {Platform,View} from 'react-native';
import {retain} from './Archive';
import {Box, Btn, Field, Line, State, T, Segmented, useColors} from './Design';
import {readOriginal, canReadNotice, type InputMode} from './readNotice';
import {requestGemini,supportsCloud} from './cloud';
import {redactNotice} from '../../../packages/contracts/gemini';
import {dayLabel,offset} from '../../../packages/contracts/calendar';
import type {Row} from '../../../packages/contracts/semantic';
import {blank,iso,localDraft,parseLines,schoolDay,types,weekdays,type Book,type Student} from './school';

export type SchoolImportPlan = {title:string;rows:string[];previous:string[];commit:()=>Promise<void>};

export function SchoolEditor({book,students,initial,today,demo,save,mode='weekly',initialInput}:{
  mode?:'weekly'|'academic';initialInput?:InputMode|'write';book:Book;students:Student[];initial:string|null;today:string;demo:boolean;save:(b:Book)=>Promise<boolean>
}){
  const [id,pick]=useState(initial||students[0]?.id);
  const p=students.find(x=>x.id===id);
  if(!p)return <State text="Önce Aile bölümünden bir öğrenci ekle." />;
  return <>
    <Line wrap>{students.map(x=><Btn key={x.id} selected={x.id===id} label={x.display_name} on={()=>pick(x.id)}/>)}</Line>
    <Editor key={id} {...{book,students,p,today,demo,save,mode,initialInput}}/>
  </>;
}

export async function importSchoolMaterial({book,students,initial,today,demo,save,mode,input,text,onProgress,owner}:{
  book:Book;students:Student[];initial:string|null;today:string;demo:boolean;owner?:string;
  save:(next:Book)=>Promise<boolean>;mode:'weekly'|'academic';input:InputMode|'write';text?:string;
  onProgress:(message:string)=>void;
}):Promise<SchoolImportPlan>{
  const p=students.find(x=>x.id===(initial||students[0]?.id));
  if(!p)throw Error('Önce bir çocuk profili ekle.');
  let original:{text:string;release?:()=>void}|undefined;
  try{
    if(input==='write')original={text:text||''};
    else original=await readOriginal(input,onProgress)||undefined;
    if(!original?.text.trim())throw Error('Belgeden okunabilir metin alınamadı.');
    if(owner&&!demo&&input!=='write'&&Platform.OS!=='web')await retain(owner,original);
    onProgress(mode==='weekly'?'Ders programı analiz ediliyor…':'Akademik takvim analiz ediliyor…');
    const result=await requestGemini(redactNotice(original.text,students.map(x=>x.display_name)),demo,mode);
    if(!Array.isArray(result?.lines)||!result.lines.length||!result.lines.every((line:unknown)=>typeof line==='string'))throw Error('Belgeden kayıt çıkarılamadı.');
    const parsed=parseLines(result.lines.join('\n'),mode==='weekly');
    const old=book.schools[p.id]||blank(today);
    const next={...old,lessons:mode==='weekly'?parsed.lessons:old.lessons,events:mode==='academic'?parsed.events:old.events};
    if(mode==='weekly'&&!next.lessons.length)throw Error('Ders programında kayıt bulunamadı.');
    if(mode==='academic'&&!next.events.length)throw Error('Akademik takvimde kayıt bulunamadı.');
    const rows=mode==='weekly'
      ? parsed.lessons.map(l=>weekdays[l.day]+' · '+l.time+' · '+l.title+(l.prep?' — '+l.prep:''))
      : parsed.events.map(e=>dayLabel(e.from)+(e.to!==e.from?' – '+dayLabel(e.to):'')+' · '+e.kind+' · '+e.title);
    const previous=mode==='weekly'
      ? old.lessons.map(l=>weekdays[l.day]+' · '+l.time+' · '+l.title+(l.prep?' — '+l.prep:''))
      : old.events.map(e=>dayLabel(e.from)+(e.to!==e.from?' – '+dayLabel(e.to):'')+' · '+e.kind+' · '+e.title);
    return {
      title:p.display_name+' · '+(mode==='weekly'?'Ders programı':'Akademik takvim'),
      rows,previous,
      async commit(){
        if(!await save({...book,schools:{...book.schools,[p.id]:next}}))throw Error('Okul bilgileri kaydedilemedi.');
      },
    };
  }finally{original?.release?.()}
}

function Editor({book,students,p,today,demo,save,mode,initialInput}:{
  mode:'weekly'|'academic';initialInput?:InputMode|'write';book:Book;students:Student[];p:Student;today:string;demo:boolean;save:(b:Book)=>Promise<boolean>
}){
  const s=book.schools[p.id]||blank(today);
  const [school,setSchool]=useState(s.school),[teacher,setTeacher]=useState(s.teacher),[section,setSection]=useState(s.section);
  const [from,setFrom]=useState(dayLabel(s.from)),[to,setTo]=useState(dayLabel(s.to));
  const [weekly,choose]=useState(mode==='weekly'),[busy,work]=useState(false),[error,fail]=useState('');
  const [lessons,setLessons]=useState(s.lessons.map(l=>[weekdays[l.day],l.time,l.title,l.prep].join(' | ')).join('\n'));
  const [events,setEvents]=useState(s.events.map(e=>[dayLabel(e.from),e.to===e.from?'':dayLabel(e.to),e.kind,e.title].join(' | ')).join('\n'));
  const [raw,source]=useState(''),[status,message]=useState('');
  const [writing,setWriting]=useState(false);
  const firstAdd=weekly?s.lessons.length===0:s.events.length===0;
  const update=weekly?setLessons:setEvents;
  async function load(mode:InputMode){
    work(true);fail('');message('');
    try{
      const original=await readOriginal(mode,message);
      try{if(original){source(original.text);await extract(original.text);}}finally{original?.release?.();}
    }catch(e){fail(e instanceof Error?e.message:'Belge okunamadı. Daha net bir görsel veya metin kullan.');setWriting(true);}
    finally{work(false);message('');}
  }
  useEffect(()=>{
    if(!initialInput)return;
    if(initialInput==='write')setWriting(true);
    else void load(initialInput);
  },[]);
  async function extract(text=raw){
    work(true);fail('');message('Gemini takvimi düzenliyor…');
    try{
      const result=await requestGemini(redactNotice(text,students.map(x=>x.display_name)),demo,weekly?'weekly':'academic');
      if(!Array.isArray(result?.lines)||!result.lines.length)throw Error();
      if(!result.lines.every((line:unknown)=>typeof line==='string'))throw Error();
      if(firstAdd){
        const parsed=parseLines(result.lines.join('\n'),weekly);
        const data={...s,school,section,teacher,from:iso(from),to:iso(to),
          lessons:weekly?parsed.lessons:s.lessons,events:weekly?s.events:parsed.events};
        if(!await save({...book,schools:{...book.schools,[p.id]:data}}))throw Error();
        return;
      }
      update(result.lines.join('\n'));
      source('');
    }catch{fail('Gemini takvimi düzenleyemedi. Metni aşağıdaki biçimde elle düzenleyebilirsin.');}
    finally{work(false);message('');}
  }
  async function commit(){
    work(true);fail('');
    try{
      const start=iso(from),end=iso(to);
      if(end<start)throw Error('Derslerin bitiş tarihi başlangıçtan önce olamaz.');
      const data={school,section,teacher,from:start,to:end,lessons:parseLines(lessons,true).lessons,events:parseLines(events,false).events};
      if(!await save({...book,schools:{...book.schools,[p.id]:data}}))throw Error('Program kaydedilemedi.');
    }catch(e){fail(e instanceof Error?e.message:'Bilgileri kontrol et.');}
    finally{work(false);}
  }
  const preview=React.useMemo(()=>{
    try{
      const parsed=parseLines(weekly?lessons:events,weekly);
      return weekly ? parsed.lessons.map(l=>weekdays[l.day]+' · '+l.time+' · '+l.title+(l.prep?' — '+l.prep:''))
        :parsed.events.map(e=>dayLabel(e.from)+(e.to!==e.from?' – '+dayLabel(e.to):'')+' · '+e.kind+' · '+e.title);
    }catch(e){return e instanceof Error?e.message:'Satırları kontrol et.'}
  },[weekly,lessons,events]);
  const [expanded,expand]=useState(false);
  if(firstAdd)return <>
    <T kind="small">{p.display_name} · {weekly?'Ders programı':'Akademik takvim'} eklenecek belgeyi seç.</T>
    {canReadNotice()?<Line wrap>
      <Btn disabled={busy} icon="camera-outline" label="Kamera" on={()=>void load('camera')}/>
      <Btn disabled={busy} icon="images-outline" label="Fotoğraf galerisi" on={()=>void load('gallery')}/>
      <Btn disabled={busy} icon="document-attach-outline" label="Dosya ekle" on={()=>void load('file')}/>
    </Line>:<State error text="Belge eklemek için güncel uygulama sürümünü kullan."/>}
    <Btn compact icon="create-outline" label="Yazarak" disabled={busy} on={()=>setWriting(true)}/>
    {writing&&<>
      <Field multiline autoCorrect={false} label={weekly?'Ders programı metni':'Akademik takvim metni'} value={raw} onChangeText={source}
        placeholder={weekly?'Pazartesi | 08:30 | Türkçe':'20.01.2027 | | Etkinlik | Okul açılışı'}/>
      <Btn primary label="Takvime kaydet" disabled={busy||!raw.trim()} on={()=>void extract()}/>
    </>}
    {!!status&&<State busy text={status}/>}
    {!!error&&<State error text={error}/>}
  </>;
  return <>
    <T kind="small">{p.display_name} · {p.grade_level?p.grade_level+'. sınıf':'Sınıf belirtilmedi'} · {demo?'Yalnızca bu oturumda saklanır.':'Bu cihazda şifreli saklanır.'}</T>
    <Field label="Okul" value={school} onChangeText={setSchool}/>
    <Field label="Şube" value={section} onChangeText={setSection}/>
    <Field label="Sınıf öğretmeni" value={teacher} onChangeText={setTeacher}/>
    <Segmented values={['Ders programı','Akademik takvim']} value={weekly?'Ders programı':'Akademik takvim'} onChange={label=>{if(!busy){choose(label==='Ders programı');fail('')}}}/>
    {weekly&&<>
      <CalendarField optional={false} label="Ders başlangıcı" value={from} onChangeText={setFrom}/>
      <CalendarField optional={false} label="Ders bitişi" value={to} onChangeText={setTo}/>
    </>}
    <Line wrap>{canReadNotice()&&<>{(['file','gallery','camera'] as const).map((mode,i)=><Btn key={mode} disabled={busy} label={['PDF / Dosya','Galeri','Kamera'][i]} on={()=>void load(mode)}/>)}</>}</Line>
    {(writing||!!raw)&&<Field multiline label="Belgeden okunan metin veya yapıştır" value={raw} maxLength={20000} onChangeText={source}/>}
    {raw.trim().length>0?<>
      <T kind="small">Aktarım seçili sekmedeki taslağı değiştirir. Kaydetmeden önce satırları kontrol et.</T>
      {supportsCloud&&<>
        <T kind="small">Gemini için kişisel bilgileri metinden çıkar. Yalnızca metin gönderilir.</T>
        <Btn disabled={busy} label="Gemini ile düzenle" on={()=>void extract()}/>
      </>}
      <Btn disabled={busy} label="Cihazda düzenle" on={()=>{update(localDraft(raw,weekly));source('');fail('')}}/>
    </>:null}
    {!!status&&<State busy text={status}/>}
    <T kind="small">{weekly?'Gün | Saat | Ders | İsteğe bağlı hazırlık. Son alan boşsa hazırlık listesine eklenmez.':'Başlangıç | Bitiş | Tür | Başlık. Tek günse bitişi boş bırak. Türler · '+types.join(', ')}</T>
    <Field multiline autoCorrect={false} label={weekly?'Haftalık dersler':'Akademik tarihler'} value={weekly?lessons:events} onChangeText={update}
      placeholder={weekly?'Pazartesi | 09:00 | Beden eğitimi | Spor çantasını hazırla':'12.01.2027 | | Toplantı | Veli toplantısı'}/>
    {typeof preview==='string'?<State error text={preview}/>:preview.length>0&&<Box>
      <T bold>Önizleme · {preview.length} {weekly?'ders':'kayıt'}</T>
      {preview.slice(0,expanded?preview.length:4).map((line,i)=><T key={i} kind="small">{line}</T>)}
      {preview.length>4&&<Btn compact label={expanded?'Daralt':'Tümünü göster'} on={()=>expand(!expanded)}/>}
    </Box>}
    <T kind="small">İki sekme birlikte kaydedilir. Silmek istediğin satırı kaldır. Öğrenci değiştirmeden önce kaydet.</T>
    {!!error&&<State error text={error}/>}
    {!!raw.trim()&&<Btn label="Okunan metni temizle" disabled={busy} on={()=>source('')}/>}
    <Btn primary label="Onayla ve takvime kaydet" disabled={busy||!!raw.trim()} on={()=>void commit()}/>
  </>;
}

function lessonIcon(title:string){
  const name=title.toLocaleLowerCase('tr-TR');
  if(/beden|spor/.test(name))return 'football';
  if(/görsel|resim|sanat/.test(name))return 'color-palette';
  if(/matematik|geometri/.test(name))return 'calculator';
  if(/fen|kimya|fizik|biyoloji/.test(name))return 'flask';
  if(/müzik/.test(name))return 'musical-notes';
  if(/bilişim|kodlama/.test(name))return 'laptop';
  if(/sosyal|coğrafya|ingilizce/.test(name))return 'globe';
  return 'book';
}

export function SchoolDays({book,students,start,count,agenda=false,lessonDate=start,lessonsOnly=false}:{
  book:Book;students:Student[];start:string;count:number;agenda?:boolean;lessonDate?:string;lessonsOnly?:boolean
}){
  const c=useColors();
  return <>{Array.from({length:count},(_,i)=>{
    const date=offset(start,i), {h,items}=schoolDay(book,students,date);
    if(agenda&&date!==lessonDate&&!h&&!items.some(x=>x.events.some(e=>e.from===date||date===start)))return null;
    if(lessonsOnly&&!items.some(x=>x.lessons.length))return null;
    if(!lessonsOnly&&!h&&!items.some(x=>x.events.length||(!agenda&&date===lessonDate&&x.lessons.length)))return null;
    if(lessonsOnly)return <View key={date} style={{gap:10}}>
      {items.filter(item=>item.lessons.length).map(({p,lessons})=><View key={p.id}>
        {students.length>1&&<T bold>{p.display_name}</T>}
        {lessons.map((lesson,index)=>{
          const icon=lessonIcon(lesson.title);
          const tone=icon==='color-palette'?1:icon==='calculator'?2:icon==='flask'?3:0;
          const title=lesson.title.trim();
          const label=title===title.toLocaleUpperCase('tr-TR')&&title.length>4
            ?title.slice(0,1)+title.slice(1).toLocaleLowerCase('tr-TR'):title;
          return <View key={lesson.time+'-'+index} style={{flexDirection:'row',alignItems:'center',gap:12,
            paddingVertical:6,minHeight:45,borderTopWidth:index?0.5:0,borderColor:c.border}}>
            <View style={{minWidth:50,maxWidth:'32%'}}><T kind="small" color={c.muted}>{lesson.time}</T></View>
            <View style={{padding:7,borderRadius:11,backgroundColor:c.night?c.sage:['#E5F0FA','#FDEEE2','#E0F5F1','#ECECFB'][tone]}}>
              <Glyph name={icon+'-outline'} size={19} color={c.night?c.inverse:['#396B98','#B95622','#138977','#575BA0'][tone]}/>
            </View>
            <T>{label}</T>
          </View>;
        })}
      </View>)}
    </View>;
    return <Box key={date}>
      <T bold>{weekdays[(new Date(date).getUTCDay()+6)%7]} · {dayLabel(date)}</T>
      {!lessonsOnly&&!!h&&<T color={c.danger} bold>{h}</T>}
      {items.map(({p,events,lessons})=><React.Fragment key={p.id}>
        {!lessonsOnly&&events.filter(e=>!agenda||date===start||e.from===date).map((e,j)=><T key={j} color={e.kind==='Tatil'?c.danger:c.ink}>{students.length>1?p.display_name+' · ':''}{e.kind} · {e.title}{agenda&&e.to>date?' · '+dayLabel(e.to)+' sonuna kadar':''}</T>)}
        {!agenda&&date===lessonDate&&lessons.length>0&&<><T bold>{p.display_name} · Ders programı · Her hafta</T>
          {lessons.map(l=><T key={l.time} kind="small">{l.time}   {l.title}</T>)}</>}
      </React.Fragment>)}
    </Box>;
  })}</>;
}

export function Tomorrow({book,students,date,rows,save}:{book:Book;students:Student[];date:string;rows:Row[];save:(b:Book)=>Promise<boolean>}){
  const {items}=schoolDay(book,students,date);
  const tasks=new Map<string,string>();
  for(const {p,lessons,events} of items){
    for(const l of lessons)if(l.prep)tasks.set(p.id+'|'+l.prep,p.display_name+' · '+l.prep);
    for(const e of events)if(e.from===date&&['Sınav','Gezi'].includes(e.kind))
      tasks.set(p.id+'|'+e.title,p.display_name+' · '+e.title+' için hazırlan');
  }
  for(const r of rows)if(r.due_date===date&&['Sınav','Ödev','Ödeme','İzin','İzin ve onay','Malzeme','Proje'].includes(r.category)){
    const child=students.find(p=>p.id===r.child_id);
    tasks.set((r.child_id||'')+'|'+r.sanitized_text,(child?child.display_name+' · ':'')+r.sanitized_text);
  }
  const done=book.date===date?book.done:[];
  if(!tasks.size)return null;
  return <Box>
    <T kind="section">Yarın için hazır mıyız?</T>
    <T kind="small">{dayLabel(date)} · {[...tasks.keys()].filter(k=>done.includes(k)).length}/{tasks.size} hazır</T>
    {[...tasks].map(([k,label])=>{
      const checked=done.includes(k);
      return <Btn key={k} selected={checked} icon={checked?'checkmark-circle':'ellipse-outline'} label={label}
        on={()=>void save({...book,date,done:checked?done.filter(v=>v!==k):[...done,k]})}/>;
    })}
  </Box>;
}
