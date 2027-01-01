import {Wordmark} from './Wordmark';
import { KeyboardScrollView } from "./KeyboardForm";
import {CalendarField} from './CalendarField';
import {TimeField} from './TimeField';
import {clockTime,normalizeClock} from '../../../packages/contracts/notifications';
import {AnalysisFlow,Reveal} from './AnalysisFlow';
import {occurrences} from './recurrence';
import { GeminiProvider, redactNotice } from '../../../packages/contracts/gemini';
import { autoNotice } from '../../../packages/contracts/autoNotice';
import { Glyph } from './Glyph';
import { sharedText } from '../../../packages/contracts/incoming';
import { overlaps, repeated, reviewNotice, weekdayOptions } from '../../../packages/contracts/review';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { supportsCloud, requestGemini } from './cloud';
import { retain } from './Archive';
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, Pressable, Image, Platform } from 'react-native';
import { Btn, Box, Line, Field, Sheet, State, T, ChoiceGrid, useColors } from './Design';
import {
  warmReader,
  canReadNotice,
  readOriginal,
  NoticeError,
  type Original,
  type InputMode,
} from './readNotice';
import {
  analyze,
  sampleNotice,
  resolve,
  categories,
  actionSchema,
  type Analysis,
  type Row,
  type Action,
  type Selection,
} from '../../../packages/contracts/semantic';
import { dayLabel } from '../../../packages/contracts/calendar';
import { asISO } from '../../../packages/contracts/inbox';
import type { ChildProfile } from '../../../packages/contracts/growth';
import type { SchoolImportPlan } from './SchoolPlan';

type Draft = {
  sourceKey?: string;
  weekday?: string;
  later?: boolean;
  family?: boolean;
  a: Action;
  start: string;
  end: string;
  child: string | null;
  selected: boolean;
  change?: Analysis['scheduleChanges'][number];
  idea: boolean;
};
type Props = {
  saveSchoolRows:(child:string,weekly:string[],academic:string[],meals:NonNullable<Analysis["meals"]>)=>Promise<void>;
  initialType?:string;
  onApproved?:()=>Promise<void>;
  onboarding?:boolean;
  autoSave?:(items:Selection[])=>Promise<Row[]>;
  removeSaved?:(id:string)=>Promise<void>;
  schoolImport?:(mode:'weekly'|'academic',input:InputMode|'write',text?:string,onProgress?:(message:string)=>void)=>Promise<SchoolImportPlan>;
  incoming?: string;
  clearIncoming: () => void;
  owner?: string;
  profiles: ChildProfile[];
  active: string | null;
  rows: Row[];
  demo: boolean;
  save: (items: Selection[]) => Promise<void>;
  openManual?: () => void;
  back: () => void;
  top: () => void;
};
const label = (date?: string | null) => (date ? dayLabel(date) : '');
const period = (a?: string | null, b?: string) => label(a) + (b ? ' – ' + label(b) : '');
function check(d: Draft, rows: Row[]) {
  const a = {
    ...d.a,
    title: d.a.title.trim(),
    uncertainty: asISO(d.start) ? undefined : d.a.uncertainty,
    date: asISO(d.start),
    end: asISO(d.end) || undefined,
  };
  const result = resolve(a, d.change, rows, d.child);
  const error =
    d.a.student && !d.child
      ? 'Öğrenci seçimi gerekiyor.'
      : !actionSchema.safeParse(a).success || (d.start && !a.date) || (d.end && !a.end)
        ? 'Başlığı ve tarih aralığını kontrol et.'
        : result.kind === 'duplicate' || (d.sourceKey && !d.change && repeated(rows,d.child,d.sourceKey,a.category))
          ? 'Planında zaten var.'
          : result.kind === 'uncertain'
            ? 'Kesin eşleşme yok. Öğrenciyi ve plandaki kaydı kontrol et.'
            : undefined;
  const old = result.kind === 'update' ? result.row : undefined;
  const rawClock=a.time||old?.details?.time;
  const clock=clockTime(rawClock);
  const description=rawClock&&!normalizeClock(rawClock)?[a.description,'Duyurudaki saat: '+rawClock].filter(Boolean).join(' · ').slice(0,480):a.description;
  const value: Selection = {
    ...a,
    time:clock,
    description,
    sourceKey: d.sourceKey,
    child_id: d.child,
    target: old?.id,
    previous: old?.due_date,
    previousTitle: old?.sanitized_text,
    previousEnd: old?.end_date,
    cancel: d.change?.cancelled,
  };
  return { error, value, old };
}
export function Inbox({ saveSchoolRows,initialType,onApproved,onboarding=false,autoSave, removeSaved, schoolImport, incoming, clearIncoming, owner, profiles, active, rows, demo, save, openManual, back, top }: Props) {
  const [preview, setPreview] = useState<string>();
  const [cloud, setCloud] = useState(false);
  const canAsk = supportsCloud && (demo || !!owner);
  const preference = 'notice.auto.v1.' + (demo ? 'demo' : owner);
  const [choice, choose] = useState(() => {
    try { return canAsk ? SecureStore.getItem(preference) : 'local'; }
    catch { return 'local'; }
  });
  const [prompt, ask] = useState<'pending' | 'settings'>();
  function decide(value: 'auto' | 'local') {
    try { SecureStore.setItem(preference, value); }
    catch {
      ask(undefined);
      fail('Tercih kaydedilemedi. Lütfen tekrar dene.');
      return;
    }
    choose(value);
    ask(undefined);
    if (prompt === 'pending') start(undefined, undefined, undefined, value);
  }
  const [kept, keep] = useState(false);
  useEffect(() => {
    warmReader();
  }, []);
  const reviewScroll = useRef<ScrollView>(null);
  const c = useColors(),
    file = useRef<Original | null>(null);
  const [added,setAdded]=useState<Row[]>([]),[showDetails,setShowDetails]=useState(false),[stage,setStage]=useState(0);
  const [contentType,setContentType]=useState(initialType||'');
  const [writing,setWriting]=useState(false);
  const [manualDate,setManualDate]=useState('');
  const [schoolImporting,setSchoolImporting]=useState(false);
  const [schoolPreview,setSchoolPreview]=useState<SchoolImportPlan>();
  const [schoolSaved,setSchoolSaved]=useState('');
  const [input, setInput] = useState(''),
    [report, setReport] = useState<Analysis>(),
    [drafts, setDrafts] = useState<Draft[]>([]);
  const [editing, edit] = useState(-1),
    [original, show] = useState(false),
    [error, fail] = useState(''),
    [progress, setProgress] = useState('');
  const [student, pick] = useState(active ?? (profiles.length === 1 ? profiles[0].id : null));
  const isSchool=contentType==='Ders programı'||contentType==='Akademik takvim';
  async function importSchool(inputMode:InputMode|'write',text?:string){
    if(!schoolImport||schoolImporting)return;
    setSchoolImporting(true);fail('');setProgress(inputMode==='write'?'Program metni kaydediliyor…':'Belge açılıyor…');
    try{
      const preview=await schoolImport(contentType==='Ders programı'?'weekly':'academic',inputMode,text,setProgress);
      setSchoolPreview(preview);setSchoolSaved('');
      setWriting(false);setInput('');setProgress('');
    }catch(e){fail(e instanceof Error?e.message:'Okul bilgileri kaydedilemedi.');setProgress('')}
    finally{setSchoolImporting(false)}
  }
  async function confirmSchoolImport(){
    if(!schoolPreview||schoolImporting||lock.current)return;
    lock.current=true;
    setSchoolImporting(true);setProgress('Takvime ekleniyor…');fail('');
    try{
      await schoolPreview.commit();
      setSchoolSaved(schoolPreview.title+' takvime eklendi.');
      setSchoolPreview(undefined);
      if(onApproved)await onApproved();
    }catch(e){
      fail(e instanceof Error?e.message:'Okul bilgileri takvime eklenemedi.');
    }finally{lock.current=false;setSchoolImporting(false);setProgress('')}
  }
  const live = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      file.current?.release?.();
    };
  }, []);
  const name = (id: string | null) => profiles.find((p) => p.id === id)?.display_name;
  function reset() {
    setAdded([]);setShowDetails(false);setStage(0);
    setSchoolPreview(undefined);setSchoolSaved('');
    setPreview(undefined);
    setCloud(false);
    keep(false);
    file.current?.release?.();
    file.current = null;
    setInput('');setManualDate('');
    setReport(undefined);
    setDrafts([]);
    edit(-1);
    fail('');
    top();
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    fail('');
    setProgress('İşleniyor…');
    try {
      await fn();
    } catch (e) {
      if (live.current)
        fail(
          e instanceof NoticeError
            ? e.message
            : report
              ? 'Plan güncellenemedi. Bağlantıyı ve mevcut kayıtları kontrol et.'
              : 'Belge okunamadı. Net bir görsel, şifresiz PDF veya duyuru metni kullan.',
        );
    } finally {
      lock.current = false;
      if (live.current) setProgress('');
    }
  }
  function start(mode?: InputMode, sample?: string, approved?: string, setting = choice) {
    return run(async () => {
      setStage(mode ? -1 : 0);
      if (mode) {
        // The native picker must finish before any analysis UI appears.
        const result = await readOriginal(mode, message => {
          if (!live.current) return;
          setStage(0);
          setProgress(message);
        });
        if (!result) return;
        if (!live.current) {
          result.release?.();
          return;
        }
        if(owner&&!demo&&Platform.OS!=='web'){
          try{await retain(owner,result)}
          catch{result.release?.();throw new NoticeError('Belge güvenli biçimde saklanamadı. Lütfen tekrar deneyin.')}
        }
        file.current?.release?.();
        file.current = result;
      }
      const text = sample || file.current?.text || input;
      if (sample) setInput(sample);
      if (!text.trim()) throw new NoticeError('Önce bir duyuru ekle.');
      setStage(1);
      const automatic = canAsk;
      setProgress(automatic || approved !== undefined ? 'Duyurunuz analiz ediliyor…' : 'Cihazda inceleniyor…');
      let doc: Analysis;
      let remote = approved !== undefined;
      if (approved !== undefined) {
        if (!canAsk) throw new NoticeError('Gemini bu sürümde kullanılamıyor.');
        doc = await analyze(approved, new GeminiProvider((text) => requestGemini(text, demo))).catch((error) => {
            if (demo && error?.message === 'DEMO_LIMIT') {
              throw new NoticeError('Deneme kotası doldu. Cihazdaki sonuçla devam edebilirsin.');
            }
            throw new NoticeError(
              'Duyuru analizi tamamlanamadı. Cihazdaki sonuç korundu. Tekrar deneyebilirsin.',
            );
          });
      } else if(canAsk){
        try{
          const redacted=redactNotice(text,profiles.map(p=>p.display_name));
          doc=await analyze(redacted,new GeminiProvider(value=>requestGemini(value,demo,'menuDocument')));
          remote=true;
        }catch{
          throw new NoticeError('Belge incelenemedi. Bağlantınızı kontrol edip tekrar deneyin.');
        }
      } else {
        const result = await autoNotice(text, profiles.map(p => p.display_name), automatic,
          value => requestGemini(contentType==='Sınav konuları'?'Bu belge sınav konularıdır. Yalnızca belgede bulunan sınav tarihini ve konularını çıkar. Tarih yoksa uydurma.\n'+value:value, demo));
        if (!live.current) return;
        doc = result.doc;
        remote = result.remote;
        if(result.warning)fail('Bazı bilgiler netleştirilemedi. Kayıtları kontrol edebilirsin.');
      }
      if (!live.current) return;
      const source = approved ?? text;
      const review = reviewNotice(doc, source);
      doc = {...doc, actions:review.actions};
      const sourceKey = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,
        text.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('tr'));
      if (!live.current) return;
      setStage(2);
      setProgress('Sonuçlar hazırlanıyor…');
      const list = [...doc.actions, ...doc.suggestions].map((a, i) => {
        const idea = i >= doc.actions.length;
        const linked = profiles.filter((p) => p.display_name === a.student);
        const child = a.student ? (linked.length === 1 ? linked[0].id : null) : student;
        const change = doc.scheduleChanges.find((s) => s.title === a.title);
        const draft = {
          sourceKey: !idea && doc.actions.filter(x => x.category === a.category).length === 1 ? sourceKey : undefined,
          weekday: !idea && a.category === 'Etkinlik' ? review.weekday : undefined,
          a,
          child,
          idea,
          change,
          start: label(a.date) || (!idea && writing && !mode && !sample && !change ? manualDate : ''),
          end: label(a.end),
          selected: false,
        };
        const match = check(draft, rows);
        draft.selected = !idea && !match.error && !match.old && !change?.cancelled;
        return draft;
      });
      reviewScroll.current?.scrollTo({ y: 0, animated: false });
      setCloud(remote);
      edit(-1);
      setReport(doc);
      setDrafts(list);
      setShowDetails(false);setAdded([]);
      setStage(3);
      top();
    });
  }
  const patch = (i: number, v: Partial<Draft>) =>
    setDrafts((ds) => ds.map((d, k) => (k === i ? { ...d, ...v } : d)));
  function students(id: string | null, select: (value: string | null) => void) {
    return (
      <Line wrap>
        {[{ id: null, display_name: 'Aile geneli' }, ...profiles].map((p) => (
          <Btn
            key={p.id || 'all'}
            label={p.display_name}
            selected={id === p.id}
            on={() => select(p.id)}
          />
        ))}
      </Line>
    );
  }
  const checked = drafts.map((d) => check(d, rows)),
    items = checked.filter((x, i) => drafts[i].selected && !x.error).map((x) => x.value);
  const invalid = checked.some((r, i) => {
    const d = drafts[i];
    return d.selected && (r.error || (!d.child && !d.family && profiles.length > 1) ||
      (!d.change && !r.value.date && (d.weekday || (d.a.category === 'Ödeme' && !d.later))));
  });
  const unique = new Set(
    items.map((a) => a.target || JSON.stringify([a.child_id, a.title.toLocaleLowerCase('tr'), a.date])),
  );
  const busy = !!progress;
  const status = (
    <>
      {busy && !schoolImporting && stage >= 0 && (
        <AnalysisFlow stage={Math.min(stage,2)} message={progress}/>
      )}
      {!!error && <State error text={error} />}
    </>
  );
  const header = (
    <Line>
      <Btn
        label="Geri"
        icon="chevron-back"
        compact
        disabled={busy}
        on={() => {
          if (report) reset();
          else back();
        }}
      />
      <T kind="section">{report ? 'Duyuru analizi' : 'Akıllı Planlama'}</T>
    </Line>
  );
  const sameProgram=!!schoolPreview?.previous.length&&JSON.stringify(schoolPreview.previous)===JSON.stringify(schoolPreview.rows);
  const addProgram=<Btn primary label="Takvime Ekle" disabled={schoolImporting||sameProgram} on={()=>void confirmSchoolImport()}/>;
  if(!report&&schoolPreview)
    return <KeyboardScrollView contentContainerStyle={{padding:18,gap:14}}>
      {header}
      <Box>
        <Line><Glyph name="calendar-outline" color={c.accent} size={30}/><View style={{flex:1,gap:4}}>
          <T kind="section">Takvime eklenecekler</T>
          <T bold>{schoolPreview.title}</T>
          <T kind="small">{schoolPreview.rows.length} kayıt çıkarıldı. Kaydetmeden önce gözden geçir.</T>
        </View></Line>
      </Box>
      {!!schoolPreview.previous.length&&!sameProgram&&<T kind="small">Onayladığında mevcut program bu yüklemeyle değişecek.</T>}
      {addProgram}
      {schoolPreview.rows.map((row,index)=><Box key={index}><T>{row}</T></Box>)}
      {!!schoolPreview.previous.length&&<Box>
        <T bold>Mevcut kayıtlarınız</T>
        <T kind="small">Onaylarsanız aşağıdaki mevcut program bu yüklemeyle değiştirilir.</T>
        {schoolPreview.previous.map((row,index)=><T key={index} kind="small">{row}</T>)}
      </Box>}
      {sameProgram&&
        <State text="Bu program zaten kayıtlı."/>}
      <T kind="small">Onayladığında bu kayıtlar aile takvimine eklenir.</T>
      {schoolImporting&&<AnalysisFlow stage={1} message={progress||'Takvime ekleniyor…'}/>}
      {!!error&&<State error text={error}/>}
      {addProgram}
      <Btn label="Vazgeç" disabled={schoolImporting} on={()=>setSchoolPreview(undefined)}/>
    </KeyboardScrollView>;
  if (!report)
    return (
      <KeyboardScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14 }}>
        {header}
        {!!schoolSaved&&<Box><Line><Glyph name="checkmark-circle" color={c.green} size={24}/><T bold>{schoolSaved}</T></Line></Box>}
        {!onboarding&&<><T kind="section">Ne eklemek istersin?</T>
        <ChoiceGrid items={[
          {label:'Ders programı',icon:'book-outline',color:'#4D79C7'},{label:'Akademik takvim',icon:'calendar-outline',color:'#D58A35'},
          {label:'Yemek listesi',icon:'restaurant-outline',color:'#68856B'},{label:'Duyuru yükle',icon:'megaphone-outline',color:'#E66B62'},{label:'Sınav konuları',icon:'school-outline',color:'#8B69B3'},
          ...(openManual?[{label:'Görev / Hatırlatma',icon:'add-circle-outline' as const,color:'#68856B'}]:[]),
        ]} value={contentType} onChange={label=>{
          if (busy) return;
          if(label==='Görev / Hatırlatma'&&openManual){openManual();return;}
          setContentType(label);setWriting(false);setInput('');setManualDate('');
        }}/></>}
        {!!contentType&&<Box>
          <T kind="small" bold>Nasıl eklemek istersin?</T>
          <Line wrap>
            <Btn compact iconColor="#E66B62" icon="camera-outline" label="Kamera" disabled={busy} on={()=>start('camera')}/>
            <Btn compact iconColor="#D58A35" icon="images-outline" label="Galeri" disabled={busy} on={()=>start('gallery')}/>
            <Btn compact iconColor="#4D79C7" icon="document-attach-outline" label="Dosya" disabled={busy} on={()=>start('file')}/>
            {!onboarding&&<Btn compact iconColor="#61A48D" icon="create-outline" label="Yazarak" disabled={busy} on={()=>{setWriting(true);if(isSchool)setInput('')}}/>}
          </Line>
          {schoolImporting&&<AnalysisFlow stage={1} message={progress||'Takvime ekleniyor…'}/>}
        </Box>}
        {incoming && <Box>
          <T bold>Paylaşılan duyuru</T>
          <T>{incoming.slice(0,180)}{incoming.length > 180 ? '…' : ''}</T>
          {sharedText(incoming).linkOnly && <T>Yalnızca bağlantı geldi. Sayfa içeriği indirilmez. Duyuru metnini de ekleyebilirsin.</T>}
          <Btn primary disabled={busy} label={input ? 'Taslağın yerine kullan' : 'Metni incelemeye al'} on={() => {
            file.current?.release?.();
            file.current = null;
            setInput(incoming);
            clearIncoming();
          }} />
          <Btn compact disabled={busy} label="Paylaşımı kaldır" on={clearIncoming} />
        </Box>}
        <T kind="small" color={c.muted}>
          Duyuru, sınav, etkinlik ve malzeme listesi ekle. <Wordmark/> tarihleri ve hazırlıkları aile planına dönüştürür.
        </T>
        {contentType&&canReadNotice()&&<T kind="tiny" color={c.muted}>PDF, PNG veya JPEG · En fazla 6 sayfa ve 10 MB</T>}
        {status}
        {file.current && error && <Btn label="Yeniden dene" on={() => start()} />}
        {profiles.length>1&&<><T kind="section">Kim için?</T>{students(student,pick)}</>}
        {(writing||!!input)&&<Field
          label={isSchool?(contentType==='Ders programı'?'Ders programını yaz':'Akademik takvim metnini yaz'):'Okuldan gelen metni yapıştırın veya yazın.'}
          multiline
          editable={!busy}
          value={input}
          placeholder={isSchool?'Program metni':'Duyuru metni'}
          onChangeText={(t) => {
            file.current?.release?.();
            file.current = null;
            setInput(t);
          }}
        />}
        {writing&&!isSchool&&<CalendarField label="Duyuru tarihi (metinde tarih yoksa)" value={manualDate} onChangeText={setManualDate} editable={!busy}/>}
        {(writing||!!input)&&<Btn
          label={isSchool?'Takvime eklenecekleri gör':'Kaydet'}
          primary={!canReadNotice() || !!input}
          disabled={busy || !input.trim()}
          on={() => start()}
        />}
        {demo && (
          <Btn
            compact
            label="SEBİT örneğini dene"
            on={() => {
              file.current?.release?.();
              file.current = null;
              start(undefined, sampleNotice);
            }}
            disabled={busy}
          />
        )}
      </KeyboardScrollView>
    );
  function card(d: Draft, i: number) {
    const { value, old, error: problem } = checked[i],
      a = d.a,
      change = d.change;
    const desc = [
      !change && period(value.date, value.end),
      value.time,
      !a.description?.includes(a.duration || '') && a.duration,
      a.amount,
      a.deadline,
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <Box key={i} tone={d.idea ? 'sand' : 'surface'}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: d.selected, disabled: !!problem || busy }}
          disabled={!!problem || busy}
          onPress={() => patch(i, { selected: !d.selected })}
          style={{ minHeight: 48, gap: 6 }}
        >
          <Line>
            <View style={{ flex: 1 }}>
              <T kind="small" bold color={c.green}>
                {[a.category, name(d.child)].filter(Boolean).join(' · ')}
              </T>
              <T bold>{a.title}</T>
            </View>
            <View
              style={{
                backgroundColor: d.selected ? c.hero : c.sage,
                borderRadius: 8,
                width: 28,
                height: 28,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T color={d.selected ? c.white : c.green}>{d.selected ? '✓' : '○'}</T>
            </View>
          </Line>
          {!!a.description && <T>{a.description}</T>}
          {a.recurrence&&<T kind="small">Tekrarlayan · {a.recurrence==='weekly'?'Her hafta':a.recurrence==='daily'?'Her gün':'Her ay'} · İlk 8 tekrar</T>}
          {!!desc && <T kind="small">{desc}</T>}
        </Pressable>
        {change && (
          <View style={{ gap: 5 }}>
            <T bold color={c.gold}>
              {change.cancelled
                ? 'İptal bildirimi'
                : old
                  ? 'Mevcut kaydı güncelle'
                  : 'Program değişikliği'}
            </T>
            <T kind="small" color={c.muted}>
              Önce · {period(change.oldDate, change.oldEnd) || 'Belirtilmedi'}
            </T>
            <T bold color={c.green}>
              Şimdi · {change.cancelled ? 'İptal' : period(value.date, value.end) || 'Belirtilmedi'}
            </T>
            {!!change.reason && <T>{change.reason}</T>}
            {old && (
              <T kind="small">
                Onay için bu kartı seç. Mevcut kayıt{' '}
                {change.cancelled ? 'plandan kaldırılacak' : 'yerinde güncellenecek'}.
              </T>
            )}
          </View>
        )}
        {!change?.cancelled&&<TimeField label="Saat" value={value.time} onChange={time=>patch(i,{a:{...a,time}})} editable={!busy}/>}
        {!!problem && <T color={c.danger}>{problem}</T>}
        {!change && (d.weekday || a.category === 'Ödeme') && (
          <View style={{gap:8}}>
            <T bold>{d.weekday ? 'Hangi ' + d.weekday + '?' : 'Ödeme için son tarih ne zaman?'}</T>
            {d.weekday && <Line wrap>
              {weekdayOptions(d.weekday,new Date(Date.now()+10800000).toISOString().slice(0,10)).map(day =>
                <Btn key={day} compact label={label(day)} selected={day===value.date}
                  on={() => patch(i,{start:label(day)})} />)}
            </Line>}
            <CalendarField label="Tarih" value={d.start}
              onChangeText={start => patch(i,{start,later:false})} />
            {!d.weekday && <Btn compact label="Henüz belli değil" selected={!!d.later}
              on={() => patch(i,{start:'',end:'',later:true})} />}
          </View>
        )}
        {!problem && overlaps(value,rows).map(r =>
          <T key={r.id} color={c.gold}>Olası çakışma · {r.sanitized_text} · {label(r.due_date)} {r.details?.time}</T>)}
        {!!a.uncertainty && !value.date && <T color={c.gold}>{a.uncertainty}</T>}
        {editing === i && !d.idea && !change && (
          <Btn
            compact
            label="İkinci bir görev oluştur"
            disabled={drafts.length >= 24 || busy}
            on={() => {
              edit(drafts.length);
              setDrafts([...drafts, { ...d, start: '', end: '', selected: false }]);
              requestAnimationFrame(() => reviewScroll.current?.scrollToEnd());
            }}
          />
        )}
        <Btn
          compact
          label={editing === i ? 'Düzenlemeyi bitir' : 'Düzenle'}
          disabled={busy}
          on={() => edit(editing === i ? -1 : i)}
        />
        {editing === i && (
          <>
            {profiles.length>1&&students(d.child, (child) => patch(i, { child, family: !child, selected: false }))}
            {!change?.cancelled && (
              <>
                <Field
                  label="Başlık"
                  maxLength={180}
                  value={a.title}
                  onChangeText={(title) => patch(i, { a: { ...a, title } })}
                />
                <T kind="small" bold>Tekrar</T>
                <Line wrap>{(['none','daily','weekly','monthly'] as const).map((repeat,n)=><Btn key={repeat} compact
                  label={['Tek sefer','Her gün','Her hafta','Her ay'][n]} selected={(a.recurrence||'none')===repeat}
                  on={()=>patch(i,{a:{...a,recurrence:repeat==='none'?undefined:repeat}})}/>)}</Line>
                {a.recurrence&&<T kind="tiny">İlk 8 tekrar eklenir. Tarihleri kaydetmeden kontrol et.</T>}
                <CalendarField
                  label="Tarih"
                  value={d.start}
                  onChangeText={(start) => patch(i, { start })}
                />
                <CalendarField
                  label="Bitiş · isteğe bağlı"
                  value={d.end}
                  onChangeText={(end) => patch(i, { end })}
                />
                {(['description', 'amount', 'duration', 'deadline'] as const).map((k, n) => (
                  <Field
                    key={k}
                    label={['Açıklama', 'Tutar', 'Süre', 'Teslim zamanı'][n]}
                    maxLength={180}
                    value={a[k] || ''}
                    onChangeText={(v) => patch(i, { a: { ...a, [k]: v || undefined } })}
                  />
                ))}
                {!change && (
                  <Line wrap>
                    {categories.map((category) => (
                      <Btn
                        key={category}
                        label={category}
                        selected={a.category === category}
                        on={() => patch(i, { a: { ...a, category } })}
                      />
                    ))}
                  </Line>
                )}
              </>
            )}
          </>
        )}
      </Box>
    );
  }
  const hasSchool=!!(report.weekly?.length||report.academic?.length||report.meals?.length);
  async function approveSelected(){
    if(hasSchool){
      if(!student)throw new NoticeError('Ders ve takvim kayıtları için bir çocuk seç.');
      await saveSchoolRows(student,report?.weekly??[],report?.academic??[],report?.meals??[]);
      setReport(r=>r&&({...r,weekly:[],academic:[],meals:[]}));
      if(!items.length){if(onApproved)await onApproved();else {reset();setSchoolSaved(report?.meals?.length?'Yemek listesi kaydedildi.':'Okul kayıtları kaydedildi.');}return;}
    }
    const expanded=items.flatMap(item=>occurrences(item));
    if(expanded.length>24)throw new NoticeError('Bir seferde en fazla 24 kayıt eklenebilir. Daha az kayıt seç.');
    if(autoSave){
      const saved=await autoSave(expanded);setAdded(list=>[...list,...saved]);setDrafts(ds=>ds.filter(d=>!d.selected));setShowDetails(false);
      if(onApproved&&saved.length&&!drafts.some(d=>!d.idea&&!d.selected))await onApproved();
    }else{await save(expanded);reset();}
  }
  const blocked=busy||invalid||unique.size!==items.length||items.length>24;
  const addAll=(!!items.length||hasSchool)&&(
    <Btn primary label={report.meals?.length&&!items.length?'Onayla ve kaydet':'Takvime Ekle'}
      disabled={blocked||drafts.some(d=>!d.idea&&!d.selected)} on={()=>void run(approveSelected)}/>
  );
  const addSelected=!!drafts.length&&(
    <Btn primary disabled={!items.length||blocked}
      label={(items.some(a=>a.target)?'Onayla ve güncelle':'Takvime Ekle')+' · '+items.length}
      on={()=>void run(approveSelected)}/>
  );
  if(!showDetails)return <View style={{flex:1}}>
    <KeyboardScrollView contentContainerStyle={{padding:18,gap:14}}>
      {header}
      <Box>
        <Line><Glyph name="checkmark-circle" color={c.accent} size={32}/><View style={{flex:1}}><T kind="section">{added.length?'Aile planın hazır':'Duyurun hazır'}</T><T kind="small">{added.length?added.length+' kayıt takvimde. İstemediğini kaldırabilirsin.':'Eklenebilecek kayıtları aşağıdan kontrol et.'}</T></View></Line>
        <T bold>{report.title}</T>
      </Box>
      {addAll}
      {added.map((row,index)=><Reveal key={row.id} delay={index*65}><Box>
        <Line><Glyph name={row.category==='Ödeme'?'wallet-outline':'calendar-outline'} color={c.ink} size={24}/>
          <View style={{flex:1,gap:4}}><T bold>{row.category==='Ödeme'?'Ödeme hatırlatması eklendi':'Takvime eklendi'}</T><T kind="small">{row.sanitized_text}</T>
          <T kind="tiny" color={c.muted}>{[label(row.due_date),row.details?.time,row.details?.amount,name(row.child_id||null)].filter(Boolean).join(' · ')}</T>
          {row.details?.recurrence&&<T kind="tiny" color={c.gold}>Tekrarlayan · {row.details.recurrence==='weekly'?'Her hafta':row.details.recurrence==='daily'?'Her gün':'Her ay'} · İlk 8 tekrar</T>}</View>
          {removeSaved&&<Pressable accessibilityRole="button" accessibilityLabel={row.sanitized_text+' kaydını sil'} disabled={busy} onPress={()=>run(async()=>{
            await removeSaved(row.id);setAdded(list=>list.filter(r=>r.id!==row.id));
          })} style={{width:48,minHeight:48,alignItems:'center',justifyContent:'center'}}><Glyph name="trash-outline" color={c.danger} size={20}/></Pressable>}
        </Line>
      </Box></Reveal>)}
      {hasSchool&&<Box><T bold>{report.meals?.length?'Menü ve okul kayıtları':'Ders programı ve akademik tarihler'}</T>
        {report.meals?.map((meal,i)=><View key={i}><T bold>{label(meal.date)} · {meal.label}</T><T kind="small">{meal.dishes.join(', ').toLocaleLowerCase('tr-TR')}</T></View>)}
        {[...(report.weekly??[]),...(report.academic??[])].map((line,i)=><T key={i}>{line.split('|').map(s=>s.trim()).filter(Boolean).join(' · ')}</T>)}
        <Line wrap>{profiles.map(p=><Btn key={p.id} label={p.display_name} selected={student===p.id} on={()=>pick(p.id)}/>)}</Line>
      </Box>}
      {(!!drafts.length||hasSchool)&&<>
        {!!drafts.length&&<T kind="section">Takviminize eklenecekler</T>}
        
        {Array.from(new Set(drafts.filter(d=>!d.idea).map(d=>d.a.category))).map(category=><Box key={category}>
          <T bold>{category}</T>
          {drafts.filter(d=>!d.idea&&d.a.category===category).map((d,i)=><T key={i} kind="small">{d.a.title}{d.start?' · '+d.start:''}</T>)}
        </Box>)}
        {(invalid||drafts.some(d=>!d.idea&&!d.selected))&&<T kind="small" color={c.gold}>Bazı kayıtları eklemeden önce tarih, çocuk veya değişiklik bilgisini kontrol edin.</T>}
        {addAll}
        {!!drafts.length&&<Btn label="Tek Tek İncele" on={()=>setShowDetails(true)}/>}
      </>}
      {!hasSchool&&!added.length&&!drafts.length&&<State text="Yeni kayıt bulunamadı veya bu duyuru zaten planında."/>}
      {!!error&&<State error text={error}/>}
      <T kind="tiny">Takvime eklenen kayıtlar burada silmediğin sürece planında kalır.</T>
    </KeyboardScrollView>
    <View style={{alignSelf:'flex-end',padding:16}}><Btn primary icon="add" label="Yeni ekle" disabled={busy} on={reset}/></View>
    {status}
  </View>;
  return (
    <View style={{ flex: 1 }}>
      <KeyboardScrollView
        ref={reviewScroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 18, gap: 12 }}
      >
        {header}
        {addSelected}
        <Btn compact label="Eklenen kayıtlar" on={()=>setShowDetails(false)}/>
        {!!incoming && <T>Yeni paylaşım bekliyor. Bu incelemeyi bitirince Yeni duyuru’ya dokun.</T>}
        <State
          text="Eklenmeden önce bilgileri netleştir"
        />
        <Box>
          <T color={c.muted} kind="small">
            {[report.source, name(student)||(profiles.length===1?profiles[0].display_name:'')].filter(Boolean).join(' · ') || 'Aile geneli'}
          </T>
          <T kind="title">{report.title}</T>
          <T bold kind="small" color={c.green}>
            {report.tags.join('  ·  ')}
          </T>
          <T>{report.summary}</T>

        </Box>
        {cloud && (
          <T kind="small" color={c.muted}>
            Tarihleri, tutarları ve öğrenci seçimini kaydetmeden önce kontrol et.
          </T>
        )}
        {preview !== undefined && (
          <Sheet title="Gemini’ye gönderilecek metin" close={() => setPreview(undefined)}>
            {demo && <T>Gemini 3.1 Flash Lite · Yalnızca örnek metin kullan. Tüm denemeler için günlük toplam 20 istek hakkı var. Kayıtlar bu oturumdaki deneme planına eklenir.</T>}
            <T>
              Yalnızca aşağıdaki metin Supabase üzerinden Google Gemini’ye iletilir. Orijinal dosya
              gönderilmez. Kişisel bilgileri kontrol et ve sil.
            </T>
            <Field
              label="Göndermeden önce düzenle"
              multiline
              value={preview}
              onChangeText={setPreview}
            />
            <T>
              Yeni sonuç mevcut taslak düzenlemelerinin yerini alır. Plana kayıt için ayrıca onay gerekir.
            </T>
            <Btn
              primary
              label="Veliyim, bu metni göndermeyi onaylıyorum"
              disabled={busy || preview.trim().length < 3 || preview.length > 20000}
              on={() => {
                setPreview(undefined);
                start(undefined, undefined, preview);
              }}
            />
            <Btn label="Cihazdaki sonuçla devam et" on={() => setPreview(undefined)} />
          </Sheet>
        )}
        {original && (
          <Sheet title="Orijinal duyuru" close={() => show(false)}>
            {file.current?.uri && !file.current.pdf && (
              <Image
                source={{ uri: file.current.uri }}
                resizeMode="contain"
                style={{ height: 330 }}
                accessibilityLabel="Yüklenen duyuru"
              />
            )}
            {file.current?.open && (
              <Btn
                label={Platform.OS === 'web' ? 'Belgeyi aç' : 'Dosyayı görüntüle veya paylaş'}
                on={() => file.current?.open?.().catch(() => fail('Dosya açılamadı.'))}
              />
            )}
            <T>{file.current?.text || input}</T>
          </Sheet>
        )}
        {!!report.insights.length && (
          <>
            <T kind="section">Bilmen gerekenler</T>
            {report.insights.map((x, i) => (
              <T key={i}>✓ {x}</T>
            ))}
          </>
        )}
        <Line><Glyph name="checkmark-circle" color={c.accent} size={26}/><T kind="section">Takvime eklenecekler · {items.length}</T></Line>
        <T kind="small">Seçili kayıtlar onayından sonra takvime yazılır.</T>
        {profiles.length > 1 && <>
          <T bold>Hangi çocuk için?</T>
          <Line wrap>{[...profiles,{id:null,display_name:'Aile geneli'}].map(p => <Btn key={p.id || 'family'} label={p.display_name}
            selected={drafts.every(d => d.child === p.id && (!!p.id || d.family))}
            disabled={busy} on={() => setDrafts(ds => ds.map(d => {
              if (d.a.student || d.change) return d;
              const next = {...d,child:p.id,family:!p.id};
              return {...next,selected:!check(next,rows).error && (d.selected || (!d.idea && !!check(d,rows).error))};
            }))} />)}</Line>
        </>}
        {!report.actions.length && <State text="Bu incelemede plana eklenecek bir işlem bulunamadı." />}
        {drafts.map((d, i) => !d.idea && card(d, i))}
        {!!report.suggestions.length && (
          <>
            <T kind="section"><Wordmark/> önerileri</T>
            <T color={c.muted}>İsteğe bağlı · Okulun talebi değil.</T>
            {drafts.map((d, i) => d.idea && card(d, i))}
          </>
        )}
        {!!report.missingInformation.length && (
          <Box>
            <T bold>Belirtilmeyen bilgiler</T>
            <T>{report.missingInformation.join(' · ')}</T>
          </Box>
        )}
        {unique.size !== items.length && <State error text="Aynı kayıt iki kez seçildi." />}

      </KeyboardScrollView>
      <View style={{ paddingHorizontal: 16, paddingVertical: 8, gap:10 }}>
        <View style={{alignSelf:'flex-end',borderRadius:28,elevation:5,shadowOpacity:0.15,shadowRadius:8,shadowOffset:{width:0,height:3}}}><Btn primary icon="add" label="Yeni ekle" on={()=>{reset();setContentType('');setWriting(false)}} disabled={busy}/></View>
        {status}
        {drafts.length > 0 && (
          <View>
          {!!invalid && <T color={c.gold}>Seçili kartlarda öğrenci, tarih ve tekrar uyarılarını kontrol et.</T>}
          {addSelected}
          </View>
        )}
      </View>
    </View>
  );
}
