import {usePortraits} from './portraits';
import {isTask,canToggle} from '../../../packages/contracts/tasks';
import * as Clipboard from 'expo-clipboard';
import { KeyboardScrollView } from "./KeyboardForm";
import {loadSharedSchool,saveSharedSchool} from './sharedSchool';
import {MealCard} from './MealCard';
import {mergeSchoolDocument} from './school';
import {names as paletteNames} from './palettes';
import {CalendarField} from './CalendarField';
import {DemoGuide,sampleBook,samplePlans} from './DemoGuide';
import {DemoFooter} from './Design';
import {Legal} from './Legal';
import {useEdgeBack} from './useEdgeBack';
import {DeleteAccount} from './DeleteAccount';
import {Competitions} from './Competitions';
import {updateWidget} from './widget';
import {useLaunchReady} from './Brand';
import {enablePush,watchPushRegistration} from './push';
import {Weather} from './Weather';
import {Avatar,avatar,MenuRow,MoveDate,Completion,symbols,tints,tintNames} from './Personal';
import {useTheme,PalettePicker} from './Design';
import {SchoolDays,importSchoolMaterial} from './SchoolPlan';
import {emptyBook, schoolDay, type Book} from './school';
import { Archive, loadBook, saveBook } from './Archive';
import React, { useEffect, useState, useRef } from 'react';
import { PanResponder, Keyboard, ScrollView, Alert, Image, View, Text, Pressable, AppState, Platform, RefreshControl, Share } from 'react-native';
import { Btn, T, Box, State, Sheet, Line, Field, useColors, Segmented, glyphs } from './Design';
import { Glyph } from './Glyph';
import { Growth, sampleJournal, type Journal } from './Growth';
import { Inbox } from './Inbox';
import { Radar, RadarPreview } from './Radar';
import { requireOptionalNativeModule } from 'expo';
import { sharedText } from '../../../packages/contracts/incoming';
const receiver = Platform.OS === 'web' ? null :
  requireOptionalNativeModule<{incoming?: () => Promise<string|null>}>('NoticeReader');
import { MonthView } from './MonthView';
import {meetingDays,upcomingWeek,noteAlerts,weekStart} from '../../../packages/contracts/home';
import { syncMeetingNotes, syncUpcoming, watchCalendar, briefEnabled, syncBrief } from './reminders';
import { briefs } from '../../../packages/contracts/brief';
import { cancelReminder, scheduleReminder, scheduled, clearReminders } from './reminders';
import {
  familyWeek,
  dayLabel,
  offset,
  preparation,
  reminderAt,
  planTitle,
  studyWeek,
} from '../../../packages/contracts/calendar';
import { asISO } from '../../../packages/contracts/inbox';
import { categories, type Row, type Selection } from '../../../packages/contracts/semantic';
export type Entry = Row;
type Member = { id: string; label: string; owner: boolean; self: boolean };
export type Store = {
  list: () => Promise<Row[]>;
  save: (items: Selection[]) => Promise<number>;
  change: (id: string, state: string) => Promise<void>;
  invite?:(email:string)=>Promise<string>;
  familyCode?:()=>Promise<string>;
  subscribe?:(refresh:()=>void)=>()=>void;
  members?: () => Promise<Member[]>;
  assign?: (id: string, user: string | null) => Promise<void>;
  add?: (name: string, grade: number) => Promise<void>;
};
const tabs = ['Bugün', 'Takvim', 'Planlama', 'Gelişim', 'Ayarlar'],
  icons = ['home', 'calendar-outline', 'list-outline', 'stats-chart-outline', 'settings-outline'];
const dates = (a: Row) =>
  a.due_date ? dayLabel(a.due_date) + (a.end_date ? ' – ' + dayLabel(a.end_date) : '') : 'Tarihsiz';
const onDay = (a: Row, d: string) => !!a.due_date && a.due_date <= d && (a.end_date || a.due_date) >= d;
const tr = (d: string, options: Intl.DateTimeFormatOptions) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('tr-TR', options);
const current = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10);
export function demoStore(): Store {
  const today = current();
  let rows=samplePlans(today);
  let seq = 0;
  return {
    list: async () => rows.filter((r) => r.status !== 'dismissed'),
    change: async (id, status) => {
      rows = rows.map((r) => (r.id === id ? { ...r, status } : r));
    },
    save: async (items) => {
      let count = 0;
      const copy = [...rows];
      for (const a of items) {
        const i = copy.findIndex(
          (r) =>
            r.id === a.target &&
            r.child_id === a.child_id &&
            r.due_date === a.previous &&
            r.status === 'confirmed',
        );
        if (a.target && i < 0) throw Error('STALE_PLAN');
        if (
          copy.some(
            (r) =>
              r.status !== 'dismissed' &&
              r.child_id === a.child_id &&
              r.due_date === a.date &&
              r.sanitized_text.toLowerCase() === a.title.toLowerCase() &&
              r.id !== a.target,
          )
        )
          continue;
        const item = {
          id: a.target || 'new' + seq++,
          child_id: a.child_id,
          sanitized_text: a.title,
          due_date: a.date,
          end_date: a.end,
          details: a,
          category: a.category,
          status: a.cancel ? 'dismissed' : 'confirmed',
        };
        if (i < 0) copy.push(item);
        else copy[i] = item;
        count++;
      }
      rows = copy;
      return count;
    },
  };
}
type Props = {
  familyId?:string;
  owner?: string;
  store: Store;
  demo?: boolean;
  journal?: Journal;
  exit?: () => void;
  familyName?: string;
  first?: boolean;
};
export function Planner({ familyId, owner, store, demo = false, journal, exit, familyName, first }: Props) {
  const c = useColors(),
    scroll = useRef<ScrollView>(null),
    lock = useRef(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const [sample] = useState(() => (demo ? sampleJournal() : undefined)),
    source = journal || sample,
    profiles = source?.profiles || [];
  const [tab, setTab] = useState(0),
    [active, select] = useState<string | null>(null),
    [rows, show] = useState<Row[]>([]);
  const tabHistory=useRef<number[]>([]);
  const [members, setMembers] = useState<Member[]>([]),
    [loaded, ready] = useState(false),
    [busy, working] = useState(false),
    [failed, error] = useState(false);
  const [notice, say] = useState(''),
    [undo, remember] = useState<Row>(),
    [alarms, setAlarms] = useState<string[]>([]);
  const [now, tick] = useState(Date.now),
    today = new Date(now + 10800000).toISOString().slice(0, 10);
  const [day, setDay] = useState(today),
    [period, view] = useState('Hafta'),
    [collapsedDate,collapseDate] = useState(''),
    [filter, status] = useState('Bekleyen'),
    [kind, category] = useState('');
  const pageStart=weekStart(today,day);
  const lastToday=useRef(today);
  useEffect(()=>{
    const previous=lastToday.current;
    lastToday.current=today;
    setDay(value=>value===previous?today:value);
  },[today]);
  const swipeWeek=React.useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>12 && Math.abs(g.dx)>1.6*Math.abs(g.dy),
    onPanResponderRelease:(_,g)=>{
      if(Math.abs(g.dx)>35)setDay(value=>offset(value,g.dx<0?7:-7));
    },
  }),[]);
  const [sheet, dialog] = useState(''),
    [focus, detail] = useState<Row>(),
    [weekly, report] = useState(false);
  const [familySettings, manageFamily] = useState(false);
  const [drafts, edit] = useState<Selection[]>([]),
    [newName, setName] = useState(''),
    [grade, setGrade] = useState(0);
  const [manual, create] = useState(false),
    [deferred, defer] = useState(0);
  const name = (id?: string | null) => profiles.find((p) => p.id === id)?.display_name;
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const [incoming, pending] = useState<string>();
  const {mode,setMode,palette}=useTheme();
  const [inviteEmail,setInviteEmail]=useState('');
  const [inviteCode,setInviteCode]=useState('');
  const [canScroll,allowScroll]=useState(true);
  const portraits=usePortraits(familyId,familySettings);
  const childLimit=profiles.length>=3;
  const [avatarId,editAvatar]=useState('');
  const [showPrivacy,privacy]=useState(false);
  const [book,setBook]=useState(()=>demo?sampleBook(today):emptyBook());
  const [guide,setGuide]=useState(false);
  const [bookReady,setBookReady]=useState(demo);
  const [bookError,bookWarning]=useState('');
  const writing=useRef(false);
  const refreshSchoolRef=useRef<()=>void>(()=>{});
  const childIds=profiles.map(p=>p.id).sort().join(',');
  const students=profiles.filter(p=>!active||p.id===active);
  useEffect(()=>{
    if(demo||!owner)return;
    let current=true;
    let sequence=0;
    function refreshSchool(){
      const request=++sequence;
      void (async()=>{
        const local=await loadBook(owner!)||emptyBook();
        const next=familyId?await loadSharedSchool(familyId,local,childIds.split(',').filter(Boolean)):local;
        if(current&&request===sequence&&!writing.current){setBook(next);setBookReady(true);}
      })().catch(()=>{if(current)bookWarning('Okul programı açılamadı. Mevcut kayıtlar korunuyor.');});
    }
    refreshSchool();
    refreshSchoolRef.current=refreshSchool;
    return ()=>{current=false;refreshSchoolRef.current=()=>{}};
  },[owner,demo,familyId,childIds,store]);
  async function persist(next:Book){
    if(!bookReady||writing.current)return false;
    writing.current=true;
    try{
      if(!demo){
        if(!owner)return false;
        if(familyId)await saveSharedSchool(familyId,book,next);
        await saveBook(owner,next);
      }
      setBook(next);bookWarning('');return true;
    }catch{bookWarning('Okul bilgileri bu cihaza kaydedilemedi.');return false;}
    finally{writing.current=false;}
  }
  useEffect(()=>{
    if(!loaded||!bookReady)return;
    void updateWidget(rows,today,book,profiles,demo).catch(()=>{});
  },[rows,today,book,bookReady,loaded,demo,profiles]);
  const [notesVersion,refreshNotes]=useState(0);
  useEffect(()=>{
    if(demo||!journal||!loaded||Platform.OS==='web')return;
    let live=true;
    async function reconcile(){
      const meetings=meetingDays(rows,bookReady?book.schools:{},childIds.split(',').filter(Boolean),today);
      const relevant=new Set([...meetings.values()].flatMap(ids=>[...ids]));
      const withNotes=new Set<string>();
      await Promise.all([...relevant].map(async id=>{
        if((await journal!.list(id,0)).length)withNotes.add(id);
      }));
      if(live)await syncMeetingNotes(noteAlerts(meetings,withNotes,Date.now()),()=>live);
    }
    void reconcile().catch(()=>{if(live)say('Veli toplantısı hatırlatması güncellenemedi.');});
    return ()=>{live=false;};
  },[demo,journal,loaded,bookReady,rows,book.schools,childIds,today,notesVersion]);
  const sections=['Seçili gün','Ders programı','Fırsat radarı'];
  const hidden=book.hidden||[];
  const enabled=(index:number)=>!hidden.includes(sections[index]);
  const currentAvatar=avatar(book,avatarId);
  const updateAvatar=(value:typeof currentAvatar)=>void persist({...book,avatars:{...book.avatars,[avatarId]:value}});
  const [morning, setMorning] = useState(false);
  const reading = useRef(false);
  useEffect(() => {
    if (!loaded || incoming || !receiver?.incoming) return;
    const receive = async () => {
      if (reading.current) return;
      reading.current = true;
      try {
        const raw = await receiver?.incoming?.();
        if (raw != null) {
          pending(sharedText(raw).text);
          setTab(2);
        }
      } catch {
        say('Paylaşım okunamadı. Tek bir metin, görsel veya PDF paylaş.');
      } finally { reading.current = false; }
    };
    void receive();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void receive();
    });
    return () => sub.remove();
  }, [loaded,incoming]);
  function go(n: number, rememberTab=true) {
    if(rememberTab&&n!==tab){
      if(n===0)tabHistory.current=[];
      else tabHistory.current.push(tab);
    }
    setTab(n);
    dialog('');
    detail(undefined);
    manageFamily(false);
    report(false);
    edit([]);
    say('');
    remember(undefined);
    create(false);
    defer(0);
    top();
  }
  function calendar(date?: string) {
    go(1);
    category('');
    status('Bekleyen');
    setDay(date || today);
    view(date ? 'Gün' : 'Hafta');
  }
  useEffect(()=>{
    if(demo)return;
    const stopPush=watchPushRegistration();
    const stopCalendar=watchCalendar((d,item)=>{calendar(d);void run(async()=>{await load();if(item){const available=await store.list();const target=available.find(r=>r.id===item);if(target)detail(target);}});},()=>go(3));
    return ()=>{stopPush();stopCalendar()};
  },[demo]);
  const near=rows.filter(r=>r.status==='confirmed'&&r.due_date&&r.due_date<=offset(today,1)&&(r.end_date||r.due_date)>=today);
  useEffect(()=>{
    if(!store.subscribe)return;
    let live=true,dirty=false,running=false;
    let timer:ReturnType<typeof setTimeout>;
    const refresh=()=>{
      dirty=true;clearTimeout(timer);
      timer=setTimeout(async()=>{
        if(!live||running)return;
        running=true;
        try{
          while(dirty&&live){
            dirty=false;
            const next=await store.list();
            const nextMembers=await store.members?.();
            if(live){show(next);if(nextMembers)setMembers(nextMembers);void syncUpcoming(next);}
          }
        }catch{if(live)say('Canlı bağlantı kesildi. Plan yenilendiğinde tekrar bağlanır.');}
        finally{running=false;}
      },250);
    };
    const stop=store.subscribe(()=>{refresh();refreshSchoolRef.current()});
    return ()=>{live=false;clearTimeout(timer);stop()};
  },[store]);
  async function load() {
    const list = await store.list();
    show(list);
    ready(true);
    error(false);
    if (!demo) {
      if (store.members)
        try {
          setMembers(await store.members());
        } catch {
          setMembers([]);
        }
      try {
        const ids = await scheduled(),
          stale = ids.filter((id) => !list.some((r) => r.id === id && r.status === 'confirmed'));
        await Promise.all(stale.map(cancelReminder));
        setAlarms(ids.filter((id) => !stale.includes(id)));
        setMorning(briefEnabled());
        if (briefEnabled()) await syncBrief(list);
        await syncUpcoming(list);
      } catch {
        say('Bildirim ayarları okunamadı.');
      }
    }
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    working(true);
    say('');
    remember(undefined);
    try {
      await fn();
    } catch {
      error(true);
      say('İşlem tamamlanamadı. Bağlantını kontrol et ve yenile.');
    } finally {
      lock.current = false;
      working(false);
    }
  }
  useEffect(() => {
    void run(load);
    const t = setInterval(() => tick(Date.now()), 60000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {tick(Date.now());refreshNotes(v=>v+1);}
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [store]);
  const scoped = rows
    .filter((r) => !active || r.child_id === active)
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  const open = scoped.filter((r) => r.status === 'confirmed'),
    overdue = (r: Row) => !!r.due_date && (r.end_date || r.due_date) < today;
  const week = familyWeek(scoped, today),
    plan = studyWeek(scoped, today, weekly ? week.next : today);
  const upcoming = upcomingWeek(open,today);
  function confirmRemoval(description:string,remove:()=>Promise<void>){
    Alert.alert('Takvimden silinsin mi?',description,[
      {text:'Vazgeç',style:'cancel'},
      {text:'Sil',style:'destructive',onPress:()=>void run(remove)},
    ]);
  }
  function removeSchool(id:string,part:'lessons'|'events',index?:number){
    const school=book.schools[id];
    const title=index!==undefined?school.events[index].title:part==='lessons'?'Ders programının tamamı':'Akademik takvimin tamamı';
    confirmRemoval(name(id)+' · '+title,async()=>{
      const next=part==='lessons'?{...school,lessons:[]}:
        {...school,events:school.events.filter((_,i)=>index!==undefined&&i!==index)};
      if(!await persist({...book,schools:{...book.schools,[id]:next}})){
        Alert.alert('Kayıt silinemedi','Lütfen tekrar dene.');
        return;
      }
      dialog('');
      say('Takvim güncellendi.');
    });
  }
  function toggle(r: Row) {
    if(lock.current||!canToggle(r))return;
    detail(undefined);
    void run(async () => {
      const done=r.status==='completed';
      const next=done?'confirmed':'completed';
      show(current=>current.map(item=>item.id===r.id?{...item,status:next}:item));
      say(done?'Bekleyenlere taşındı.':'Tamamlandı.');
      if(!done)remember(r);
      try{
        await store.change(r.id,next);
      }catch(e){
        show(current=>current.map(item=>item.id===r.id?{...item,status:r.status}:item));
        remember(undefined);
        throw e;
      }
      if(demo)setAlarms(ids=>ids.filter(id=>id!==r.id));
      else{
        void cancelReminder(r.id).catch(()=>{});
        void store.list().then(updated=>{
          show(updated);
          void syncUpcoming(updated).catch(()=>{});
          if(briefEnabled())void syncBrief(updated).catch(()=>{});
        }).catch(()=>{});
      }
    });
  }
  async function save(items: Selection[], moving=false) {
    const n = await store.save(items);
    if(moving&&!n){say('Bu kayıt zaten var.');return;}
    let warning = '';
    for (const item of items)
      if (item.target && alarms.includes(item.target)) {
        const id = item.target;
        const time = item.date && !item.cancel ? reminderAt(item.date, Date.now()) : undefined;
        try {
          if (!demo) await cancelReminder(id);
          if (!time || (!demo && !(await scheduleReminder(id, time, {title:item.title,category:item.category,date:item.date})))) {
            setAlarms((ids) => ids.filter((v) => v !== id));
            if (!item.cancel) warning = ' Hatırlatmayı yeniden ayarla.';
          }
        } catch {
          warning = ' Bildirim saatini kontrol et.';
        }
      }
    if(moving){
      calendar(items[0].date!);
    }else{
      select(null);
      calendar();
    }
    say((n ? n + ' kayıt işlendi.' : 'Bu kayıtlar zaten planında.') + warning);
    try {
      await load();
    } catch {
      error(true);
      say('Kaydedildi. Planı yenile.');
    }
  }
  function moveItem(row:Row,date:string){
    const previous=row.due_date;
    if(!previous||!row.child_id)return;
    if(rows.some(r=>r.id!==row.id&&r.status==='confirmed'&&r.child_id===row.child_id&&r.due_date===date&&r.sanitized_text===row.sanitized_text)){
      detail(undefined);say('Bu kayıt o tarihte zaten var.');top();return;
    }
    const end=row.end_date?offset(date,(Date.parse(row.end_date)-Date.parse(previous))/86400000):undefined;
    const item:Selection={...row.details,title:row.sanitized_text,category:row.category as Selection['category'],
      child_id:row.child_id,target:row.id,previous,previousEnd:row.end_date||null,
      previousTitle:row.sanitized_text,date,end,cancel:false};
    detail(undefined);
    void run(()=>save([item],true));
  }
  function prep(items: ReturnType<typeof preparation>, child: string | null, more = 0) {
    edit(items.map((i) => ({ ...i, category: 'Ödev', child_id: child })));
    defer(more);
    detail(undefined);
    top();
  }
  function icon(name: string, on: () => void, access: string) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={access}
        onPress={on}
        style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Glyph name={name} color={c.ink} />
      </Pressable>
    );
  }
  function heading(title: string, action?: string, fn?: () => void) {
    return (
      <Line>
        <View style={{ flex: 1 }}>
          <T kind="section">{title}</T>
        </View>
        {action && fn && <Btn compact label={action} on={fn} />}
      </Line>
    );
  }
  function list(items: Row[], empty = 'Bu seçim için kayıt yok.', panel: 'daily'|'next'|'default'='default') {
    return items.length ? (
      <View style={{ backgroundColor: c.surface, shadowColor:c.ink,shadowOpacity:c.night?0:0.08,shadowRadius:8,shadowOffset:{width:0,height:3}, borderRadius: tab===0?15:21, paddingHorizontal: tab===0?10:14 }}>
        {items.map((r, i) => {
          const warm = ['Sınav', 'Ödeme', 'Etkinlik'].includes(r.category);
          return (
            <View
              key={r.id}
              style={{
                borderTopWidth: i ? 1 : 0,
                borderColor: c.border,
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => detail(r)}
                style={{
                  flex: 1,
                  paddingVertical: tab===0?6:12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: tab===0?48:58,
                }}
              >
                <View style={{ backgroundColor: panel==="next"?c.sand:warm ? c.lemon : i%2?c.lemon:c.sand, borderRadius: tab===0?10:13, padding: tab===0?6:9 }}>
                  <Glyph
                    name={glyphs[r.category] || 'calendar-outline'}
                    size={20}
                    color={warm ? c.gold : c.green}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold={tab!==0}>{r.child_id&&!active?symbols[avatar(book,r.child_id).symbol]+' ':''}{planTitle(r.sanitized_text).split('\n')[0]}</T>
                  {planTitle(r.sanitized_text).includes('\n')&&<T kind="small" color={c.muted}>{planTitle(r.sanitized_text).split('\n')[1]}</T>}
                  <T kind="small" color={overdue(r) && r.status === 'confirmed' ? c.danger : c.muted}>
                    {[
                      overdue(r) && r.status === 'confirmed' ? 'Gecikti' : null,
                      panel==='daily'?null:dates(r),
                      r.details?.time,
                      r.category,
                      !active && name(r.child_id),
                      r.details?.amount,
                      members.find((m) => m.id === r.assignee)?.label,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </T>
                </View>
              </Pressable>
              {canToggle(r)&&icon(
                r.status === 'completed' ? 'checkbox' : 'square-outline',
                () => toggle(r),
                (r.status === 'completed' ? 'Geri al · ' : 'Tamamla · ') + r.sanitized_text,
              )}
            </View>
          );
        })}
      </View>
    ) : (
      <View style={{paddingHorizontal:panel==='daily'?14:0}}><T color={c.muted}>{empty}</T></View>
    );
  }
  function eventColor(category:string){
    if(category==='Sınav')return '#897BFF';
    if(category==='Ödev')return '#38B992';
    if(category==='Tatil')return c.accent;
    if(category==='Toplantı'||category==='Etkinlik')return '#FA8155';
    return '#588BD1';
  }
  function strip(start: string, records:Row[]=open, includeSchool=true) {
    return (
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const d = offset(start, i),
            selected = day === d,
            school = schoolDay(book,students,d),
            closed = school.h || school.items.some(x=>x.events.some(e=>e.kind==='Tatil')),
            marks = new Set(records.filter(r=>onDay(r,d)).map(r=>eventColor(r.category)));
          if(includeSchool)school.items.forEach(x=>x.events.forEach(e=>marks.add(eventColor(e.kind))));
          const mark=marks.size>0;
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={dayLabel(d) + (school.h || (closed?' Tatil':'')) + (mark ? ' · Kayıt var' : '')}
              accessibilityState={{ selected }}
              onPress={() => setDay(d)}
              style={{
                flex: 1,
                minHeight: 62, alignItems:'center',
              }}
            >
              <T kind="tiny" color={closed?c.danger:c.muted}>{tr(d,{weekday:'short'})}</T>
              <View style={{width:tab===0?34:38,maxWidth:'100%',minHeight:tab===0?34:38,borderRadius:24,alignItems:'center',justifyContent:'center',
                backgroundColor:selected?c.accent:closed?c.holiday:'transparent'}}>
                <Text style={{fontFamily:'InterBold',fontSize:tab===0?19:16,color:selected?c.white:c.ink}}>{Number(d.slice(-2))}</Text>
              </View>
              <View style={{flexDirection:'row',gap:3,height:7}}>
                {!selected&&Array.from(marks).slice(0,3).map(color=><View key={color} style={{width:6,height:6,borderRadius:3,backgroundColor:color}}/>)}
              </View>
            </Pressable>
          );
        })}
      </View>
    );
  }
  const studentButton = (
    <Btn label={name(active) || 'Aile geneli'} icon="chevron-down" on={() => dialog('Öğrenci seç')} />
  );
  const selectedSchoolDay=schoolDay(book,students,day);
  const hasLessons=selectedSchoolDay.items.some(item=>item.lessons.length>0);
  const daily=open.filter(r=>onDay(r,day)).sort((a,b)=>(a.details?.time||'99').localeCompare(b.details?.time||'99'));
  const todayView = (
    <>
      <Line>
        <View style={{flex:1}}>
          <T kind="title">{familyName&&familyName.trim()!=='Ailem'?`Merhaba ${familyName.trim().replace(/\s+ailesi?$/i,'')} ailesi`:'Merhaba'}</T>
          <T bold color={c.muted}>{tr(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</T>
        </View>
        <View>
          {icon('notifications-outline',()=>dialog('Yaklaşan bildirimler'),'Bildirimler · '+near.length+' yaklaşan kayıt')}
          {!!near.length&&<View pointerEvents="none" style={{position:'absolute',right:0,top:0,minWidth:19,borderRadius:12,paddingHorizontal:4,backgroundColor:c.accent,alignItems:'center'}}><T kind="tiny" bold color={c.onAccent}>{near.length}</T></View>}
        </View>
      </Line>
      <Weather/>
      <View style={{gap:10,marginTop:12}}>
        <Line>
          <View style={{flex:1}}><T kind="section">{pageStart===today?'Önümüzdeki 7 gün':tr(pageStart,{day:'numeric',month:'short'})+' – '+tr(offset(pageStart,6),{day:'numeric',month:'short'})}</T></View>
          {profiles.length===1?<T kind="small" bold>{profiles[0].display_name}</T>:studentButton}
        </Line>
        <View {...swipeWeek.panHandlers}>
          {strip(pageStart)}
        </View>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
          {icon('chevron-back',()=>setDay(offset(day,-7)),'Önceki 7 gün')}
          {day!==today&&<Btn compact label="Bugün" on={()=>setDay(today)}/>}
          {icon('chevron-forward',()=>setDay(offset(day,7)),'Sonraki 7 gün')}
        </View>
      </View>
      {enabled(0)&&<>
        {heading(day===today?'Bugün neler var?':tr(day,{weekday:'long',day:'numeric',month:'long'}),'Tümü ›',()=>{go(1);view('Ajanda');setDay(day);category('');status('Bekleyen');})}
        {daily.length ? list(daily,undefined,'daily') : <T kind="small" color={c.muted}>{day===today?'Bugün için plan yok.':'Seçili gün için plan yok.'}</T>}
      </>}
      {heading('Yaklaşanlar','Tümü ›',()=>{go(1);view('Ajanda');setDay(today);category('');status('Önümüzdeki 7 gün');})}
      {upcoming.length ? list(upcoming.slice(0,3),undefined,'next') : <T kind="small" color={c.muted}>Önümüzdeki 7 günde başka plan yok.</T>}
      {bookReady&&<MealCard book={book} students={students} date={day} today={today}/>}
      {enabled(1)&&<>
      {heading('Ders programı', 'Takvim ›', () => calendar(day))}
      {bookReady&&hasLessons
        ? <SchoolDays lessonDate={day} book={book} students={students} start={day} count={1} lessonsOnly/>
        : <T kind="small" color={c.muted}>{bookReady?'Bu gün için ders programı yok.':'Ders programı yükleniyor…'}</T>}
      </>}
      {enabled(2)&&<>
        {heading('Fırsat radarı','Tümü ›',()=>dialog('Fırsat radarı'))}
        <Box><RadarPreview today={today} grade={students.length===1?students[0].grade_level||undefined:undefined}/></Box>
      </>}
    </>
  );
  const start = offset(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const visible = (filter==='Önümüzdeki 7 gün' ? upcoming : scoped).filter(
    (r) =>
      (!kind || kind === r.category) &&
      (filter === 'Tamamlanan' ? r.status === 'completed' : r.status === 'confirmed') &&
      (filter === 'Geciken'
        ? overdue(r)
        : filter === 'Tarihsiz'
          ? !r.due_date
          : filter === 'Yaklaşan'
            ? !!r.due_date && r.due_date > today
            : true),
  );
  const byDate = visible.filter(
    (r) =>
      period === 'Ajanda' ||
      (period === 'Hafta' &&
        !!r.due_date &&
        r.due_date <= offset(start, 6) &&
        (r.end_date || r.due_date) >= start) ||
      onDay(r, day),
  );
  const showSchool=!kind&&filter==='Bekleyen';
  function calendarRows(date:string,compact=false){
    const records=byDate.filter(r=>onDay(r,date)&&(!compact||(!onDay(r,day)&&(r.due_date===date||date===start))))
      .sort((a,b)=>(a.details?.time||'99').localeCompare(b.details?.time||'99'));
    const school=schoolDay(book,students,date);
    const events=showSchool?school.items.flatMap(({p,events})=>events
      .filter(e=>!compact||(!(e.from<=day&&day<=e.to)&&(date===start||date===e.from)))
      .map(e=>({title:e.title,kind:e.kind,student:p.display_name,id:p.id,index:book.schools[p.id].events.indexOf(e)}))):[];
    if(showSchool&&school.h)events.unshift({title:school.h,kind:'Tatil',student:'',id:'',index:-1});
    if(!records.length&&!events.length)return null;
    function row(title:string,type:string,subtitle:string,record?:Row){
      const color=eventColor(type);
      return <Line>
        <View style={{width:56}}><T kind="small" color={c.muted}>{compact?tr(date,{day:'numeric',month:'short'}):record?.details?.time||'Tüm gün'}</T></View>
        <View style={{padding:7,borderRadius:11,backgroundColor:color+'20'}}>
          <Glyph name={type==='Sınav'?'document-text-outline':glyphs[type]||'calendar-outline'} size={19} color={c.night?c.inverse:color}/>
        </View>
        <View style={{flex:1}}>
          <T>{title}</T>
          {!!subtitle&&<T kind="tiny" color={c.muted}>{subtitle}</T>}
        </View>
        <Glyph name="chevron-forward" color={c.muted} size={17}/>
      </Line>;
    }
    return <View key={date}>
      {events.map((e,i)=><Pressable key={i} accessibilityRole="button" onPress={()=>e.id?Alert.alert(e.title,e.student+' · '+dayLabel(date),[
          {text:'Günü aç',onPress:()=>calendar(date)},
          {text:'Etkinliği sil',style:'destructive',onPress:()=>removeSchool(e.id,'events',e.index)},
          {text:'Kapat',style:'cancel'},
        ]):calendar(date)}
        style={{paddingVertical:9,borderBottomWidth:0.5,borderColor:c.border}}>
        {row(e.title,e.kind,students.length>1?e.student:'')}
      </Pressable>)}
      {records.map(r=><Pressable key={r.id} accessibilityRole="button" onPress={()=>detail(r)}
        style={{paddingVertical:9,borderBottomWidth:0.5,borderColor:c.border}}>
        {row(r.sanitized_text,r.category,[compact&&r.details?.time,students.length>1&&name(r.child_id),r.details?.amount,overdue(r)&&r.status==='confirmed'&&'Gecikti'].filter(Boolean).join(' · '),r)}
      </Pressable>)}
    </View>;
  }
  const weekDates=tab===1&&period==='Hafta'?Array.from({length:7},(_,i)=>offset(start,i)):[];
  const remainingDays=weekDates.filter(d=>d>day).map(d=>calendarRows(d,true)).filter(Boolean);
  const earlierDays=weekDates.filter(d=>d<day).map(d=>calendarRows(d,true)).filter(Boolean);
  const study = plan.items.length > 0 && (
    <Btn label="Haftalık çalışma planı öner" on={() => prep(plan.items, active, plan.deferred)} />
  );
  const planView = weekly ? (
    <>
      <Btn compact label="Takvime dön" on={() => report(false)} />
      <T kind="title">Haftalık özet</T>
      <Box tone="hero">
        <T color={c.inverse}>
          {dayLabel(week.monday)} – {dayLabel(offset(week.next, -1))}
        </T>
        <T color={c.white} bold>
          {week.total} kaydın {week.finished} tanesi tamamlandı.
        </T>
        <T color={c.inverse}>
          {week.overdue} geciken · {week.undated} tarihsiz
        </T>
      </Box>
      <T kind="section">Gelecek hafta</T>
      <T>
        {week.upcoming} bekleyen · {week.exams} sınav
      </T>
      {study}
      {week.days.map((d) => (
        <View key={d.date} style={{ gap: 6 }}>
          {heading(dayLabel(d.date), 'Günü aç', () => calendar(d.date))}
          {list(d.items)}
        </View>
      ))}
    </>
  ) : (
    <>
      <Line>
        <View style={{ flex: 1 }}>
          <T kind="title">Takvim</T>
        </View>
        {profiles.length>1&&<Pressable accessibilityRole="button" onPress={()=>dialog('Öğrenci seç')} style={{maxWidth:'48%',minHeight:44,justifyContent:'center'}}>
          <Line><T bold>{name(active)||'Aile geneli'}</T><Glyph name="chevron-down" color={c.ink} size={16}/></Line>
        </Pressable>}
        {students.some(p=>book.schools[p.id]?.events.length||book.schools[p.id]?.lessons.length)&&
          icon('ellipsis-horizontal',()=>dialog('Takvimi yönet'),'Takvimi yönet')}
        {icon('options-outline',()=>dialog('Filtrele'),'Filtrele')}
      </Line>
      <Segmented compact values={['Gün','Hafta','Ay','Ajanda']} value={period} onChange={view}/>
      {!!kind && <Line wrap>{['Bekleyen','Tamamlanan'].map(k=><Btn key={k} selected={filter===k} label={k} on={()=>{status(k);view('Ajanda')}}/>)}</Line>}
      {period === 'Ay' ? (
        <MonthView
          key={active || 'family'}
          today={today}
          rows={visible}
          schools={kind ? [] : students.flatMap(p=>book.schools[p.id]?[book.schools[p.id]]:[])}
          picked={day}
          select={(d) => {
            if (d) setDay(d);
            else view('Ajanda');
          }}
        />
      ) : (
        period !== 'Ajanda' && (
          <>
            <Line>
              <View style={{flex:1}}><T bold>{tr(day,{month:'long',year:'numeric'})}</T></View>
              <Btn compact label="Bugün" on={()=>setDay(today)}/>
              {icon('chevron-back', () => setDay(offset(day, period === 'Gün' ? -1 : -7)), 'Önceki')}
              {icon('chevron-forward', () => setDay(offset(day, period === 'Gün' ? 1 : 7)), 'Sonraki')}
            </Line>
            {strip(start,visible,showSchool)}
          </>
        )
      )}
      <View style={{borderTopWidth:0.5,borderColor:c.border,paddingTop:5}}>
        <Line>
          <View style={{flex:1}}><T kind="section">{period==='Ajanda'?'Ajanda':tr(day,{day:'numeric',month:'long',weekday:'long'})}</T></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Seçili güne görev ekle" onPress={() => {
            create(true);
            edit([{ title: '', date: day, category: categories.find(k=>k===kind) || 'Hatırlatma', child_id: active }]);
            top();
          }} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
            <Glyph name="add" size={28} color={c.accent}/>
          </Pressable>
        </Line>
      </View>
      {(kind || filter !== 'Bekleyen') && (
        <Btn
          label={[filter, kind, 'Temizle'].filter(Boolean).join(' · ')}
          on={() => {
            category('');
            status('Bekleyen');
          }}
        />
      )}
      {period==='Ajanda'?<>
        {showSchool&&<>
          <T kind="small">Akademik takvim · Önümüzdeki 30 gün</T>
          <SchoolDays lessonDate={day} book={book} students={students} start={today} count={30} agenda/>
          {hasLessons&&<><T kind="section">Ders programı · {dayLabel(day)}</T>
            <SchoolDays book={book} students={students} start={day} count={1} lessonsOnly/></>}
        </>}
        {list(byDate,'Bu seçimde başka plan kaydı yok.')}
      </>:<>
        {calendarRows(day)??<T kind="small" color={c.muted}>Bu gün için plan yok.</T>}
        {showSchool&&hasLessons&&<>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:collapsedDate!==day}}
            onPress={()=>collapseDate(collapsedDate===day?'':day)}
            style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44}}>
            <T kind="section">Ders programı</T>
            <Glyph name={collapsedDate===day?'chevron-down':'chevron-up'} color={c.ink}/>
          </Pressable>
          {collapsedDate!==day&&<SchoolDays book={book} students={students} start={day} count={1} lessonsOnly/>}
        </>}
        {!!remainingDays.length&&<>
          <T kind="section">Haftanın devamı</T>
          {remainingDays}
        </>}
        {!!earlierDays.length&&<>
          <T kind="section">Haftanın önceki günleri</T>
          {earlierDays}
        </>}
      </>}
      <Btn
        label="Haftalık özet ve gelecek hafta"
        on={() => {
          report(true);
          top();
        }}
      />
      {study}
    </>
  );
  const growthView = source
    ? <Growth key={active || 'all'} journal={source} demo={demo} initial={active} plans={rows}
        onNotesChanged={()=>refreshNotes(v=>v+1)} onSelect={select} onOpenRadar={()=>dialog('Fırsat radarı')} />
    : <State text="Gözlem günlüğü açılamadı." error />;
  const familySettingsView = (
    <>
      <Btn compact label="Ayarlara dön" on={() => manageFamily(false)} />
      <Line><Glyph name="people-outline" color={c.accent} size={30}/><T kind="title">Aile üyeleri</T></Line>
      <T>{familyName || 'Ailem'} · {profiles.length} öğrenci</T>
      {profiles.length>1&&<Btn label="Aile geneli" selected={!active} on={() => select(null)} />}
      <Box>
        {profiles.map((p) => (
          <Line key={p.id}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active === p.id }}
            onPress={() => select(p.id)}
            style={{ flex:1, minHeight: 54, justifyContent: 'center' }}
          >
            <Line>
              <Avatar photo={portraits.photos[p.id]} {...avatar(book,p.id)}/>
              <View style={{ flex: 1 }}>
                <T bold>{p.display_name}</T>
                <T kind="small" color={c.muted}>{p.grade_level?p.grade_level+'. sınıf':'Sınıf belirtilmedi'}</T>
              </View>
              <Glyph name={active === p.id ? 'checkmark-circle' : 'ellipse-outline'} color={c.green} />
            </Line>
          </Pressable>
          <Btn compact label="Profil" on={()=>{editAvatar(p.id);dialog('Çocuk profili')}}/>
          </Line>
        ))}
      </Box>
      <Box>
        <T kind="section">Ebeveynler</T>
        {members.map(m=><T key={m.id}>{m.label} · {m.owner?'Aile yöneticisi':'Ebeveyn'}</T>)}
        {store.invite&&members.some(m=>m.self&&m.owner)&&<Btn label="İkinci ebeveyni davet et" on={()=>dialog('Ebeveyn daveti')}/>}
      </Box>
      {!!portraits.error&&<State error text={portraits.error}/>}
      {store.add && (childLimit
        ? <T kind="small">Bir aileye en fazla 3 çocuk eklenebilir.</T>
        : <Btn label="Çocuk ekle" on={()=>{setName('');setGrade(0);dialog('Çocuk ekle')}}/>)}
    </>
  );
  const profileView = (
    familySettings ? familySettingsView : <>
      <Line><Glyph name="person-circle" size={44} color={c.accent}/>
        <View style={{flex:1}}><T kind="title">Ayarlar</T><T kind="small">{demo?'Deneme modu · Bu oturum':familyName||'Aile hesabı'}</T></View>
      </Line>
      <T kind="section">Tercihler</T>
      <Box>
        <MenuRow icon="moon-outline" title="Görünüm" value={paletteNames[palette]+' · '+mode} on={()=>dialog('Görünüm')}/>
        {bookReady&&<MenuRow icon="options-outline" title="Ana sayfam" on={()=>dialog('Ana sayfam')}/>}
        <MenuRow icon="notifications-outline" title="Hatırlatmalar" on={()=>dialog('Hatırlatmalar')}/>
      </Box>
      <T kind="section">Ailem ve kayıtlarım</T>
      <Box>
        <MenuRow icon="people-outline" title="Aile üyelerini yönet" on={()=>manageFamily(true)}/>
        <MenuRow icon="trending-up-outline" title="Gelişim raporu" on={()=>go(3)}/>
        <MenuRow icon="refresh-outline" title="Planı yenile" on={()=>run(load)}/>
        {owner&&<Archive owner={owner}/>}
        <MenuRow icon="lock-closed-outline" title="Gizlilik politikası" on={()=>dialog('Gizlilik politikası')}/>
        <MenuRow icon="help-circle-outline" title="Destek" on={()=>dialog('Destek')}/>
      </Box>
      {!demo&&owner&&<MenuRow icon="trash-outline" title="Hesabımı sil" on={()=>dialog('Hesabımı sil')}/>}
      {exit&&<Btn label={demo?'Girişe dön':'Çıkış yap'} on={exit}/>}
    </>
  );
  const review = (
    <>
      <T kind="title">{manual ? 'Görev ekle' : 'Sınava hazırlık'}</T>
      {deferred > 0 && <T>Diğer sınavlar için kaydettikten sonra yeniden plan iste.</T>}
      {drafts.map((a, i) => {
        const patch = (p: Partial<Selection>) =>
          edit(drafts.map((x, k) => (k === i ? { ...x, ...p } : x)));
        return (
          <Box key={i}>
            <Field
              label="Görev"
              value={a.title}
              maxLength={180}
              onChangeText={(title) => patch({ title })}
            />
            <DateField key={String(i) + a.title} initial={a.date} change={(date) => patch({ date })} />
            {manual && (
              <Line wrap>
                {categories.map((category) => (
                  <Btn
                    key={category}
                    label={category}
                    selected={a.category === category}
                    on={() => patch({ category })}
                  />
                ))}
              </Line>
            )}
            {drafts.length > 1 && (
              <Btn label="Öneriyi çıkar" compact on={() => edit(drafts.filter((_, k) => k !== i))} />
            )}
          </Box>
        );
      })}
      <Btn
        label="Onayla ve plana ekle"
        primary
        disabled={
          busy || drafts.some((d) => !d.title.trim() || d.date === 'invalid' || (!manual && !d.date))
        }
        on={() => run(() => save(drafts))}
      />
      <Btn
        label="Vazgeç"
        on={() => {
          edit([]);
          create(false);
          defer(0);
        }}
      />
    </>
  );
  const alarmTime = focus?.due_date ? reminderAt(focus.due_date, now) : undefined;
  const edgeBack=useEdgeBack(()=>{
    if(drafts.length){edit([]);top();return;}
    const previous=tabHistory.current.pop();
    go(previous??0,false);
  },tab!==0||drafts.length>0);
  useLaunchReady(loaded||failed);
  if(!loaded&&!failed)return null;
  if(demo&&guide)return <View style={{flex:1,backgroundColor:c.bg}}>
    <DemoGuide today={today} rows={rows} book={book} visit={(target,date,child,item)=>{
      go(target);setDay(date);select(child);view('Hafta');category('');status('Bekleyen');
      detail(item);setGuide(false);
    }}/>
    <DemoFooter/>
  </View>;
  return (
    <View {...edgeBack} style={{ flex: 1, backgroundColor: c.bg }}>
      {demo&&<Btn compact icon="list-outline" label="Senaryoları keşfet" on={()=>setGuide(true)}/>}
      {tab === 2 && loaded ? (
        <Inbox saveSchoolRows={async(child,weekly,academic,meals)=>{if(!await persist(mergeSchoolDocument(book,child,today,weekly,academic,meals)))throw Error('Okul bilgileri kaydedilemedi.')}}
          schoolImport={(mode,input,text,onProgress)=>importSchoolMaterial({
            book,students:profiles,initial:active,today,demo,owner,mode,input,text,onProgress:onProgress||(()=>{}),
            save:async next=>{if(!await persist(next))return false;say('Okul bilgileri takvime kaydedildi.');return true;},
          })}
          incoming={incoming}
          clearIncoming={() => pending(undefined)}
          owner={owner}
          profiles={profiles}
          active={active}
          rows={rows}
          autoSave={async items=>{
            const before=await store.list(),ids=new Set(before.map(r=>r.id));
            await store.save(items);
            const next=await store.list();show(next);
            if(!demo)void syncUpcoming(next).catch(()=>{});
            return next.filter(r=>!ids.has(r.id)&&items.some(item=>item.title===r.sanitized_text&&item.category===r.category&&item.date===r.due_date&&(item.child_id||null)===(r.child_id||null)));
          }}
          removeSaved={async id=>{
            await store.change(id,'dismissed');
            const next=await store.list();show(next);
            if(!demo)void syncUpcoming(next).catch(()=>{});
          }}
          save={save}
          back={() => go(0)}
          top={top}
          demo={demo}
        />
      ) : (
        <KeyboardScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={busy} onRefresh={() => run(load)} />}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 8,
            paddingBottom: 26,
            gap: 9,
            maxWidth: 640,
            width: '100%',
            alignSelf: 'center',
          }}
        >
          {!!bookError&&<State error text={bookError}/>}
          {notice!=="Tamamlandı." && !!notice && <State text={notice} error={failed} />}
          {failed && <Btn label="Yeniden dene" on={() => run(load)} />}

          {!loaded && !failed && <State busy text="Aile planı yükleniyor…" />}
          {!!drafts.length
            ? review
            : tab === 3
              ? growthView
              : tab === 4
                ? profileView
                : loaded
                  ? tab === 0
                    ? todayView
                    : planView
                  : null}
        </KeyboardScrollView>
      )}
      {!keyboardVisible && <View style={{zIndex:2}}>
        {!rows.some(r=>r.details?.sourceKey)&&tab===0&&<Box>
          <T bold>İlk adımını birlikte atalım</T>
          <T kind="small">Akademik takvim, ders programı veya bir okul duyurusu ekle.</T>
          <Btn primary label="Planlama ile başla" icon="add-circle-outline" on={()=>go(2)}/>
        </Box>}
        {undo&&tab!==2&&<Completion key={undo.id} category={undo.category} title={undo.sanitized_text}
          onUndo={()=>toggle({...undo,status:'completed'})}
          onClose={()=>{remember(undefined);say('')}}/>}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: c.bg,
          paddingVertical: 2,
          borderTopWidth: 1,
          borderColor: c.border,
        }}
      >
        {tabs.map((label, i) => (
          <Pressable
            key={i}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === tab }}
            accessibilityLabel={i === 2 ? 'Akıllı Planlama, okul içeriği ekle' : label}
            onPress={() => {
              if (tab !== i) {go(i);if(i===1){view('Hafta');setDay(today);}}
              else top();
            }}
            style={({ pressed }) => ({
              flex: 1, marginHorizontal: 3, borderRadius: 19, minHeight: 54,
              alignItems: 'center', justifyContent: 'center', gap: 3,
              backgroundColor: 'transparent',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View style={{width:27,height:27,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:i===2?c.accent:'transparent'}}>
              <Glyph name={i===2?'add':icons[i]} color={i===2?c.white:tab===i?c.accent:c.ink} size={22}/>
            </View>
            <T kind="tiny" bold={tab === i} color={tab===i?c.active:c.ink}>
              {label}
            </T>
          </Pressable>
        ))}
      </View>
      </View>}
      {!keyboardVisible && <DemoFooter/>}
      {!!sheet && (
        <Sheet title={sheet} close={() => dialog('')}>
          {sheet==='Takvimi yönet'?<>
            {students.map(p=>{
              const school=book.schools[p.id];
              if(!school||(!school.lessons.length&&!school.events.length))return null;
              return <View key={p.id} style={{gap:8}}>
                <T bold>{p.display_name}</T>
                {!!school.lessons.length&&<Btn icon="trash-outline" label="Ders programını sil" on={()=>removeSchool(p.id,'lessons')}/>}
                {!!school.events.length&&<Btn icon="trash-outline" label="Akademik takvimi sil" on={()=>removeSchool(p.id,'events')}/>}
                {school.events.map((e,i)=><Btn key={i} icon="trash-outline" label={dayLabel(e.from)+' · '+e.title} on={()=>removeSchool(p.id,'events',i)}/>)}
              </View>;
            })}
          </>:sheet==='Gizlilik politikası'?<Legal/>:sheet==='Destek'?<Legal support/>:sheet==='Hesabımı sil'&&owner?<DeleteAccount owner={owner}/>:sheet==='Yarışmalar'?<Competitions familyId={familyId} profiles={profiles} initial={active} demo={demo}
            addToCalendar={async items=>{await store.save(items);const next=await store.list();show(next);if(!demo)void syncUpcoming(next).catch(()=>{});}}/>
          :sheet==='Yaklaşan bildirimler'?<>

            <T>Bugün ve yarın</T>
            {!near.length&&<State text="Bugün veya yarın için yaklaşan kayıt yok."/>}
            {near.map(r=><MenuRow key={r.id} icon={glyphs[r.category]||'calendar-outline'} title={r.sanitized_text}
              value={r.due_date===today?'Bugün':r.due_date===offset(today,1)?'Yarın':'Devam ediyor'} on={()=>calendar(r.due_date!)}/>)}
            {!demo&&Platform.OS!=='web'&&<Btn label="Bildirimlere izin ver" on={()=>run(async()=>{
              try{if(await enablePush()){await syncUpcoming(rows);refreshNotes(v=>v+1);say('Sunucu bildirimleri açıldı.');}else if(await syncUpcoming(rows,true)){refreshNotes(v=>v+1);say('Yerel hatırlatmalar açıldı.');}else{say('Bildirim izni gerekiyor. iPhone ayarlarından açabilirsin.');}}catch(e){say(e instanceof Error?e.message:'Bildirimler açılamadı.');return;}

            })}/>}
            <Btn compact label="Hatırlatma ayarları" on={()=>dialog('Hatırlatmalar')}/>
          </>:sheet==='Ebeveyn daveti'?<>
            <T>Davet edeceğin ebeveynin giriş yapacağı e-posta adresini yaz.</T>
            <Field label="E-posta" value={inviteEmail} onChangeText={setInviteEmail} autoCapitalize="none" keyboardType="email-address"/>
            <Btn label="Davet kodu oluştur" disabled={busy} on={()=>run(async()=>{if(store.invite)setInviteCode(await store.invite(inviteEmail.trim()))})}/>
            {!!inviteCode&&inviteCode.length!==6&&<><T>Davet kodu 7 gün geçerli. Diğer ebeveyn hesabına giriş yaptıktan sonra Aileye katıl alanına bu kodu girebilir.</T><Text selectable style={{color:c.ink}}>{inviteCode}</Text></>}
            {store.familyCode&&<Btn label="E-posta olmadan aile kodu oluştur" disabled={busy} on={()=>run(async()=>setInviteCode(await store.familyCode!()))}/>}
            {!!inviteCode&&inviteCode.length===6&&<><T kind="small">Tek kullanımlık kod 10 dakika geçerlidir. Kodu güvendiğiniz kişiyle paylaşın.</T><Text selectable style={{color:c.ink,fontSize:30,letterSpacing:5,textAlign:'center'}}>{inviteCode}</Text>
            <Btn label="Kodu kopyala" on={()=>run(async()=>{
              await Clipboard.setStringAsync(inviteCode);
              say('Aile kodu kopyalandı.');
            })}/>
            <Btn label="Paylaş" on={()=>run(async()=>{
              await Share.share({message:'planO aile katılım kodunuz: '+inviteCode+'. Kod tek kullanımlıktır ve 10 dakika geçerlidir.'});
            })}/></>}
          </>:sheet==='Görünüm'?<>
            {(['Sistem','Açık','Koyu'] as const).map(m=><Btn key={m} label={m} selected={mode===m} on={()=>setMode(m)}/>)}
            <PalettePicker/>
          </>:sheet==='Ana sayfam'?<>
            <T kind="small">Ana sayfada görmek istediğin bölümleri seç.</T>
            {sections.map((label,i)=><Btn key={label} selected={enabled(i)} label={label}
              icon={enabled(i)?'checkmark-circle':'ellipse-outline'}
              on={()=>void persist({...book,hidden:enabled(i)?[...hidden,label]:hidden.filter(v=>v!==label)})}/>)}
            <Btn compact label="Tümünü göster" on={()=>void persist({...book,hidden:[]})}/>
          </>:sheet==='Çocuk profili'?<>
            <Line><Avatar {...currentAvatar} photo={portraits.photos[avatarId]}/><T kind="section">{name(avatarId)}</T></Line>
            {familyId&&<>
              <T kind="small">Seçtiğin fotoğrafın küçük bir kopyasını yalnızca ailenin aktif üyeleri görebilir.</T>
              <Btn icon="image-outline" label={portraits.photos[avatarId]?'Fotoğrafı değiştir':'Fotoğraf ekle'}
                disabled={portraits.pending} on={()=>void portraits.change(avatarId)}/>
              {!!portraits.photos[avatarId]&&<Btn label="Fotoğrafı kaldır" disabled={portraits.pending}
                on={()=>Alert.alert('Profil fotoğrafı kaldırılsın mı?','Tüm aile üyeleri yeniden avatarı görecek.',[
                  {text:'Vazgeç',style:'cancel'},
                  {text:'Kaldır',style:'destructive',onPress:()=>void portraits.change(avatarId,true)}
                ])}/>}
              {!!portraits.error&&<State error text={portraits.error}/>}
            </>}
            {bookReady&&!portraits.photos[avatarId]&&<>
            <Line wrap>{symbols.map((label,symbol)=><Btn key={label} label={label} selected={symbol===currentAvatar.symbol} on={()=>updateAvatar({...currentAvatar,symbol})}/>)}</Line>
            <Line wrap>{tints.map((color,tint)=><Pressable key={color} accessibilityRole="button" accessibilityLabel={tintNames[tint]} accessibilityState={{selected:tint===currentAvatar.tint}} onPress={()=>updateAvatar({...currentAvatar,tint})}
              style={{backgroundColor:color,width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'}}>
              {tint===currentAvatar.tint&&<Glyph name="checkmark" color={c.onAccent}/>}
            </Pressable>)}</Line>
            </>}
          </> : sheet === 'Fırsat radarı' ? (
            <><Btn label="Katıldığımız yarışmalar" icon="trophy-outline" on={()=>dialog('Yarışmalar')}/><Radar today={today} grade={students.length===1?students[0].grade_level||undefined:undefined}
              add={(title,date)=>{go(1);create(true);edit([{title,date:date||today,category:'Hatırlatma',child_id:active}]);}}/></>
          ) : sheet === 'Öğrenci seç' ? (
            <>
              {[...(profiles.length>1?[{ id: null, display_name: 'Aile geneli' }]:[]), ...profiles].map((p) => (
                <Btn
                  key={p.id || 'all'}
                  label={p.display_name}
                  selected={active === p.id}
                  on={() => {
                    select(p.id);
                    dialog('');
                  }}
                />
              ))}
            </>
          ) : sheet === 'Filtrele' ? (
            <>
              <T bold>Durum</T>
              <Line wrap>
                {['Bekleyen', 'Yaklaşan', 'Geciken', 'Tamamlanan', 'Tarihsiz'].map((k) => (
                  <Btn
                    key={k}
                    label={k}
                    selected={filter === k}
                    on={() => {
                      status(k);
                      view('Ajanda');
                    }}
                  />
                ))}
              </Line>
              <T bold>Kategori</T>
              <Line wrap>
                {['', ...new Set(scoped.map((r) => r.category))].map((k) => (
                  <Btn key={k} label={k || 'Tümü'} selected={kind === k} on={() => category(k)} />
                ))}
              </Line>
              <Btn primary label="Uygula" on={() => dialog('')} />
            </>
          ) : sheet === 'Çocuk ekle' ? (
            <>
              <Field label="Takma ad" value={newName} maxLength={80} onChangeText={setName} />
              <Line wrap>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <Btn key={n} label={n + '. sınıf'} selected={grade === n} on={() => setGrade(n)} />
                ))}
              </Line>
              <Btn
                primary
                disabled={childLimit || !grade || !newName.trim() || busy}
                label="Kaydet"
                on={() => {
                  dialog('');
                  run(async () => {
                    try{await store.add?.(newName.trim(),grade);}
                    catch(e){
                      if((e as {message?:string})?.message==='FAMILY_CHILD_LIMIT'){
                        Alert.alert('Çocuk sınırına ulaşıldı','Bir aileye en fazla 3 çocuk eklenebilir.');
                        return;
                      }
                      throw e;
                    }
                  });
                }}
              />
            </>
          ) : (
            <>
              <T>
                {demo
                  ? 'Deneme modunda bildirim gönderilmez.'
                  : 'Her kayıt için kendi cihazında hatırlatma açabilirsin.'}
              </T>
              <Box>
                <T bold>Sabah özeti · 07.00</T>
                <T>Bugünün işleri ve yarının hazırlıkları. İstanbul saatine göre önümüzdeki 14 gün için planlanır. Plan yenilendikçe güncellenir.</T>
                {briefs(rows,now).slice(0,2).map(b=><T key={b.day}>{dayLabel(b.day)} · {b.due} iş, {b.next} hazırlık</T>)}
                {!demo && Platform.OS!=='web' && <Btn disabled={busy} label={morning?'Sabah özetini kapat':'Sabah özetini aç'} on={()=>run(async()=>{
                  if(await syncBrief(rows,!morning)) setMorning(!morning);
                  else {dialog('');say('Bildirim izni gerekiyor. Cihaz ayarlarından açabilirsin.');}
                })}/>}
              </Box>
              {list(
                rows.filter((r) => alarms.includes(r.id)),
                'Planlanmış hatırlatma yok.',
              )}
              {!!alarms.length && (
                <Btn
                  label="Tüm hatırlatmaları kapat"
                  on={() =>
                    run(async () => {
                      if (!demo) await clearReminders();
                      setMorning(false);
                      setAlarms([]);
                    })
                  }
                />
              )}
            </>
          )}
        </Sheet>
      )}
      {focus && (
        <Sheet scrollEnabled={canScroll} title={planTitle(focus.sanitized_text).replace('\n',' ')} close={() => {allowScroll(true);detail(undefined)}}>
          <T>{[name(focus.child_id), focus.category, dates(focus)].filter(Boolean).join(' · ')}</T>
          {[
            focus.details?.description,
            focus.details?.duration,
            focus.details?.time,
            focus.details?.amount,
            focus.details?.deadline,
          ].map((t, i) => (t ? <T key={i}>{t}</T> : null))}
          {focus.status === 'confirmed' && (
            <>
              {focus.child_id&&focus.due_date&&<MoveDate date={focus.due_date} scroll={allowScroll} onMove={d=>moveItem(focus,d)}/>}
              {focus.category === 'Sınav' && focus.due_date && focus.due_date > today && (
                <Btn
                  label="Çalışma planı öner"
                  on={() =>
                    prep(
                      preparation(focus.sanitized_text, focus.due_date!, today),
                      focus.child_id || null,
                    )
                  }
                />
              )}
              <ReminderEditor
                key={focus.id}
                initial={alarmTime}
                today={today}
                active={alarms.includes(focus.id)}
                save={time=>run(async()=>{
                  if(!demo&&!await scheduleReminder(focus.id,time,{
                    title:focus.sanitized_text,
                    category:focus.category,
                    date:focus.due_date,
                    time:focus.details?.time,
                    amount:focus.details?.amount
                  }))throw Error('Bildirim iznini ve tarihi kontrol et.');
                  setAlarms(a=>[...a.filter(id=>id!==focus.id),focus.id]);
                  detail(undefined);
                  say(demo?'Önizleme · Bildirim gönderilmez.':'Hatırlatma kuruldu.');
                })}
                remove={()=>run(async()=>{
                  if(!demo)await cancelReminder(focus.id);
                  setAlarms(a=>a.filter(id=>id!==focus.id));
                  detail(undefined);
                  say('Hatırlatma kaldırıldı.');
                })}/>
              {isTask(focus.category) && !!members.length && store.assign && (
                <>
                  <T bold>Sorumlu</T>
                  <Line wrap>
                    {[{ id: null, label: 'Atanmamış' }, ...members].map((m) => (
                      <Btn
                        key={m.id || 'none'}
                        selected={(focus.assignee || null) === m.id}
                        label={m.label}
                        on={() => {
                          detail(undefined);
                          run(async () => {
                            await store.assign!(focus.id, m.id);
                            await load();
                          });
                        }}
                      />
                    ))}
                  </Line>
                </>
              )}
            </>
          )}
          {canToggle(focus)&&<Btn
            primary
            label={focus.status === 'completed' ? 'Geri al' : 'Tamamla'}
            on={() => toggle(focus)}
          />}
          <Btn label="Takvimden sil" icon="trash-outline" iconColor={c.danger} on={()=>confirmRemoval(focus.sanitized_text,async()=>{
            await store.change(focus.id,'dismissed');
            detail(undefined);
            show(items=>items.filter(r=>r.id!==focus.id));
            setAlarms(ids=>ids.filter(id=>id!==focus.id));
            await load();
            say('Kayıt takvimden silindi.');
          })}/>
        </Sheet>
      )}
    </View>
  );
}
function DateField({ initial, change }: { initial: string | null; change: (v: string | null) => void }) {
  const [value, set] = useState(initial && initial !== 'invalid' ? dayLabel(initial) : '');
  return (
    <CalendarField
      label="Tarih"
      value={value}
      onChangeText={(v) => {
        set(v);
        change(v.trim() ? asISO(v) || 'invalid' : null);
      }}
    />
  );
}


function ReminderEditor({initial,today,active,save,remove}:{initial?:number;today:string;active:boolean;save:(time:number)=>void;remove:()=>void}){
  const [open,setOpen]=useState(false);
  const suggested=initial?new Date(initial+10800000).toISOString():null;
  const [date,setDate]=useState(dayLabel(suggested?.slice(0,10)||today));
  const [time,setTime]=useState(suggested?.slice(11,16)||'07:00');
  const stamp=Date.parse(asISO(date)+'T'+time+':00+03:00');
  return <><Btn label={active?'Hatırlatmayı düzenle':'Hatırlat'} on={()=>setOpen(!open)}/>
    {open&&<Box><CalendarField label="Hatırlatma tarihi" value={date} onChangeText={setDate} optional={false}/>
      <Line><Btn label="07:00" selected={time==='07:00'} on={()=>setTime('07:00')}/><Btn label="20:00" selected={time==='20:00'} on={()=>setTime('20:00')}/></Line>
      <Field label="Saat (SS:DD)" value={time} onChangeText={setTime} maxLength={5} placeholder="14:30"/>
      <Btn label="Hatırlatmayı kaydet" disabled={!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!(stamp>Date.now())} on={()=>save(stamp)}/>
      {active&&<Btn label="Hatırlatmayı kaldır" on={remove}/>}
    </Box>}
  </>;
}
