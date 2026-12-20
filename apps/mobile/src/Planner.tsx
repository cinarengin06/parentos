import {Legal} from './Legal';
import {useEdgeBack} from './useEdgeBack';
import {DeleteAccount} from './DeleteAccount';
import {Competitions} from './Competitions';
import {updateWidget} from './widget';
import {Brand,useLaunchReady} from './Brand';
import {enablePush} from './push';
import {Weather} from './Weather';
import {Avatar,avatar,MenuRow,MoveDate,Completion,symbols,tints,tintNames} from './Personal';
import {useTheme} from './Design';
import {SchoolEditor, SchoolDays, Tomorrow} from './SchoolPlan';
import {emptyBook, schoolDay, type Book} from './school';
import { Archive, loadBook, saveBook } from './Archive';
import React, { useEffect, useState, useRef } from 'react';
import { Image, View, Text, ScrollView, Pressable, AppState, Platform, RefreshControl } from 'react-native';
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
import { syncUpcoming, watchCalendar, briefEnabled, syncBrief } from './reminders';
import { briefs } from '../../../packages/contracts/brief';
import { cancelReminder, scheduleReminder, scheduled, clearReminders } from './reminders';
import {
  familyWeek,
  dayLabel,
  offset,
  preparation,
  reminderAt,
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
  subscribe?:(refresh:()=>void)=>()=>void;
  members?: () => Promise<Member[]>;
  assign?: (id: string, user: string | null) => Promise<void>;
  add?: (name: string, grade: number) => Promise<void>;
};
const tabs = ['Bugün', 'Takvim', 'Inbox', 'Üyeler', 'Ayarlar'],
  icons = ['home', 'calendar-outline', 'add', 'people-outline', 'person-circle-outline'];
const dates = (a: Row) =>
  a.due_date ? dayLabel(a.due_date) + (a.end_date ? ' – ' + dayLabel(a.end_date) : '') : 'Tarihsiz';
const onDay = (a: Row, d: string) => !!a.due_date && a.due_date <= d && (a.end_date || a.due_date) >= d;
const tr = (d: string, options: Intl.DateTimeFormatOptions) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('tr-TR', options);
const current = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10);
export function demoStore(): Store {
  const today = current();
  let rows: Row[] = [
    {
      id: 'e',
      sanitized_text: 'SEBİT SDU-2',
      due_date: '2026-12-08',
      end_date: '2026-12-09',
      category: 'Sınav',
      status: 'confirmed',
      child_id: 'a',
    },
    {
      id: 'm',
      sanitized_text: 'Matematik yazılısı',
      due_date: offset(today, 4),
      category: 'Sınav',
      status: 'confirmed',
      child_id: 'a',
    },
    {
      id: 'p',
      sanitized_text: 'Gezi izin formunu imzala',
      due_date: today,
      category: 'İzin',
      status: 'confirmed',
      child_id: 'a',
    },
    {
      id: 'f',
      sanitized_text: 'Bilim şenliği',
      due_date: offset(today, 2),
      category: 'Etkinlik',
      status: 'confirmed',
      child_id: 'b',
    },
    {
      id: 't',
      sanitized_text: 'Gezi ücretini kontrol et',
      due_date: null,
      category: 'Ödeme',
      status: 'confirmed',
      child_id: 'b',
    },
  ];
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
    [period, view] = useState('Ay'),
    [filter, status] = useState('Bekleyen'),
    [kind, category] = useState('');
  const [sheet, dialog] = useState(''),
    [focus, detail] = useState<Row>(),
    [growth, diary] = useState(false),
    [weekly, report] = useState(false);
  const [drafts, edit] = useState<Selection[]>([]),
    [newName, setName] = useState(''),
    [grade, setGrade] = useState(0);
  const [manual, create] = useState(false),
    [deferred, defer] = useState(0);
  const name = (id?: string | null) => profiles.find((p) => p.id === id)?.display_name;
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const [incoming, pending] = useState<string>();
  const {mode,setMode}=useTheme();
  const [schoolMode,setSchoolMode]=useState<'weekly'|'academic'>('weekly');
  const [inviteEmail,setInviteEmail]=useState('');
  const [inviteCode,setInviteCode]=useState('');
  const [canScroll,allowScroll]=useState(true);
  const [avatarId,editAvatar]=useState('');
  const [showPrivacy,privacy]=useState(false);
  const [book,setBook]=useState(emptyBook);
  const [bookReady,setBookReady]=useState(demo);
  const [bookError,bookWarning]=useState('');
  const writing=useRef(false);
  const students=profiles.filter(p=>!active||p.id===active);
  useEffect(()=>{
    if(demo||!owner)return;
    let current=true;
    loadBook(owner).then(data=>{
      if(current){setBook(data||emptyBook());setBookReady(true);}
    }).catch(()=>{if(current)bookWarning('Okul programı açılamadı. Mevcut kayıtlar korunuyor.');});
    return ()=>{current=false};
  },[owner,demo]);
  async function persist(next:Book){
    if(!bookReady||writing.current)return false;
    writing.current=true;
    try{
      if(!demo){
        if(!owner)return false;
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
  const sections=['Kategori sayaçları','Yarın için hazırlık','Haftalık takvim','Yaklaşanlar','Diğer kayıtlar','Fırsat radarı'];
  const hidden=book.hidden||[];
  const enabled=(index:number)=>!hidden.includes(sections[index]);
  const currentAvatar=avatar(book,avatarId);
  const updateAvatar=(value:typeof currentAvatar)=>void persist({...book,avatars:{...book.avatars,[avatarId]:value}});
  const schoolButton=<Line wrap>
    <Btn label="Ders programı" icon="book-outline" disabled={!bookReady} on={()=>{setSchoolMode('weekly');dialog('Ders programı')}}/>
    <Btn label="Akademik takvim" icon="calendar-outline" disabled={!bookReady} on={()=>{setSchoolMode('academic');dialog('Akademik takvim')}}/>
  </Line>;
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
    diary(false);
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
    return watchCalendar(d=>{calendar(d);void run(load);});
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
    const stop=store.subscribe(refresh);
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
      if (s === 'active') tick(Date.now());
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
  const urgent = open.filter((r) => overdue(r) || onDay(r, today)),
    future = open.filter((r) => r.due_date && r.due_date > today);
  const week = familyWeek(scoped, today),
    plan = studyWeek(scoped, today, weekly ? week.next : today);
  const count = urgent.length,
    soon = future.filter((r) => r.due_date! <= offset(today, 6));
  function toggle(r: Row) {
    if(lock.current)return;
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
          if (!time || (!demo && !(await scheduleReminder(id, time)))) {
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
        <Glyph name={name} color={c.green} />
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
  function list(items: Row[], empty = 'Bu seçim için kayıt yok.') {
    return items.length ? (
      <View style={{ backgroundColor: c.surface, borderRadius: 18, paddingHorizontal: 12 }}>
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
                  paddingVertical: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 58,
                }}
              >
                <View style={{ backgroundColor: warm ? c.sand : c.sage, borderRadius: 12, padding: 9 }}>
                  <Glyph
                    name={glyphs[r.category] || 'calendar-outline'}
                    size={20}
                    color={warm ? c.gold : c.green}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold>{r.child_id&&!active?symbols[avatar(book,r.child_id).symbol]+' ':''}{r.sanitized_text}</T>
                  <T kind="small" color={overdue(r) && r.status === 'confirmed' ? c.danger : c.muted}>
                    {[
                      overdue(r) && r.status === 'confirmed' ? 'Gecikti' : null,
                      dates(r),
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
              {icon(
                r.status === 'completed' ? 'checkmark-circle' : 'ellipse-outline',
                () => toggle(r),
                (r.status === 'completed' ? 'Geri al · ' : 'Tamamla · ') + r.sanitized_text,
              )}
            </View>
          );
        })}
      </View>
    ) : (
      <T color={c.muted}>{empty}</T>
    );
  }
  function strip(start: string) {
    return (
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const d = offset(start, i),
            selected = (tab === 0 ? today : day) === d,
            school = schoolDay(book,students,d),
            closed = school.h || school.items.some(x=>x.events.some(e=>e.kind==='Tatil')),
            mark = open.some((r) => onDay(r, d)) || school.items.some(x=>x.events.length);
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={dayLabel(d) + (school.h || (closed?' Tatil':'')) + (mark ? ' · Kayıt var' : '')}
              accessibilityState={{ selected }}
              onPress={() => (tab === 0 ? calendar(d) : setDay(d))}
              style={{
                flex: 1,
                minHeight: 62,
                paddingVertical: 7,
                borderRadius: 13,
                alignItems: 'center',
                backgroundColor: selected ? c.hero : closed ? c.holiday : c.surface,
              }}
            >
              <T kind="tiny" color={selected ? c.inverse : c.muted}>
                {tr(d, { weekday: 'short' })}
              </T>
              <T bold color={selected ? c.white : c.ink}>
                {Number(d.slice(-2))}
              </T>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: closed ? (selected?c.accent:c.danger) : mark ? (selected ? c.accent : c.gold) : 'transparent',
                }}
              />
            </Pressable>
          );
        })}
      </View>
    );
  }
  const studentButton = (
    <Btn label={name(active) || 'Aile geneli'} icon="chevron-down" on={() => dialog('Öğrenci seç')} />
  );
  const todayView = (
    <>
      <Brand/>
      <Line>
        <View style={{flex:1}}>
          <T kind="title">{new Date(now+10800000).getUTCHours()<12?'Günaydın':'Merhaba'}{familyName && familyName!=='Ailem'?', '+familyName:''}</T>
          <T color={c.muted} kind="small">{count?count+' iş seni bekliyor.':'Bugün için bekleyen iş yok.'}</T>
        </View>
        {bookReady&&icon('options-outline',()=>dialog('Ana sayfam'),'Ana sayfayı düzenle')}
        <View>
          {icon('notifications-outline',()=>dialog('Yaklaşan bildirimler'),'Bildirimler · '+near.length+' yaklaşan kayıt')}
          {!!near.length&&<View pointerEvents="none" style={{position:'absolute',right:0,top:0,minWidth:19,borderRadius:12,paddingHorizontal:4,backgroundColor:c.accent,alignItems:'center'}}><T kind="tiny" bold color={c.onAccent}>{near.length}</T></View>}
        </View>
      </Line>
      <Weather/>
      <View style={{marginTop:0,marginHorizontal:0,backgroundColor:c.surface,borderRadius:20,padding:12}}>
        <Line>
          <View style={{flex:1}}><T kind="section">Bugün</T><T kind="small">{tr(today,{day:'numeric',month:'long',weekday:'short'})}</T></View>
          {studentButton}
        </Line>
      </View>
      {enabled(0)&&<View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>
        {['Ödev','Sınav','Etkinlik','Ödeme'].map((k,i)=>{
          const total=open.filter(r=>r.category===k).length;
          return <Pressable key={k} accessibilityRole="button" accessibilityLabel={total+' bekleyen '+k}
            onPress={()=>{calendar();category(k)}} style={{flex:1,minWidth:65,backgroundColor:c.surface,borderRadius:17,paddingVertical:12,alignItems:'center',gap:3}}>
            <Glyph name={glyphs[k]} size={23} color={c.night?c.secondary:['#4459A9','#985008','#B44032','#94511E'][i]}/>
            <T kind="section">{total}</T><T kind="tiny" bold>{k}</T>
          </Pressable>
        })}
      </View>}
      {heading('Bugünün planı', 'Tümü →', () => calendar())}
      {list([...urgent].sort((a,b)=>(a.due_date||'').localeCompare(b.due_date||'')||(a.details?.time||'99').localeCompare(b.details?.time||'99')).slice(0, 4), 'Bugün tamamlaman gereken bir iş yok.')}
      {enabled(1)&&bookReady&&<Tomorrow book={book} students={students} date={offset(today,1)} rows={open} save={persist}/>}
      {enabled(2)&&<>
      {heading('Önümüzdeki 7 gün', 'Takvime git', () => {
        go(1);
        view('Ay');
        setDay(today);
        category('');
        status('Bekleyen');
      })}
      {strip(today)}
      </>}
      {enabled(3)&&<>
      {heading('Yaklaşanlar', 'Haftalık özet', () => {
        go(1);
        report(true);
      })}
      {list(soon.slice(0, 3), 'Önümüzdeki altı günde tarihli iş yok.')}
      {open.some((r) => !r.due_date) && (
        <Btn
          label={open.filter((r) => !r.due_date).length + ' tarihsiz kayıt'}
          on={() => {
            calendar();
            status('Tarihsiz');
          }}
        />
      )}
      </>}
      {enabled(4)&&<>
      {['Sınav', 'Ödeme', 'Etkinlik'].map((k) => {
        const items = open.filter(
          (r) => r.category === k && !urgent.includes(r) && !soon.slice(0, 3).includes(r),
        );
        return items.length ? (
          <View key={k} style={{ gap: 8 }}>
            {heading(k, 'Tümü', () => {
              calendar();
              category(k);
            })}
            {list(items.slice(0, 2))}
          </View>
        ) : null;
      })}
      </>}
      {enabled(5)&&<>
      {heading('Fırsat radarı', 'Tümünü gör →', () => dialog('Fırsat radarı'))}
      <RadarPreview today={today} grade={profiles.find(p => p.id === active)?.grade_level} />
      </>}
    </>
  );
  const start = offset(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const visible = scoped.filter(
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
          <T kind="title">{kind==='Ödeme'?'Ödemeler':kind==='Ödev'?'Ödevler':'Aile takvimi'}</T>
        </View>
        {studentButton}
        {icon(
          'add-circle',
          () => {
            create(true);
            edit([{ title: '', date: day, category: categories.find(k=>k===kind) || 'Hatırlatma', child_id: active }]);
            top();
          },
          'Görev ekle',
        )}
      </Line>
      <Segmented values={['Gün','Hafta','Ay','Ajanda']} value={period} onChange={view}/>
      {!kind&&<Line wrap>{schoolButton}<Btn label="Yarışmalar" icon="trophy-outline" disabled={!demo&&!familyId} on={()=>dialog('Yarışmalar')}/></Line>}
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
              {icon('chevron-back', () => setDay(offset(day, period === 'Gün' ? -1 : -7)), 'Önceki')}
              <View style={{ flex: 1 }}>
                <Btn compact label="Bugün" on={() => setDay(today)} />
              </View>
              {icon('chevron-forward', () => setDay(offset(day, period === 'Gün' ? 1 : 7)), 'Sonraki')}
            </Line>
            {strip(start)}
          </>
        )
      )}
      {heading(
        period === 'Ajanda'
          ? 'Ajanda'
          : period === 'Hafta'
            ? dayLabel(start) + ' haftası'
            : dayLabel(day),
        'Filtrele',
        () => dialog('Filtrele'),
      )}
      {(kind || filter !== 'Bekleyen') && (
        <Btn
          label={[filter, kind, 'Temizle'].filter(Boolean).join(' · ')}
          on={() => {
            category('');
            status('Bekleyen');
          }}
        />
      )}
      {!kind&&filter==='Bekleyen'&&<>
        {period==='Ajanda'&&<T kind="small">Okul takvimi · Önümüzdeki 30 gün</T>}
        <SchoolDays lessonDate={day||today} book={book} students={students} start={period==='Hafta'?start:period==='Ajanda'?today:day}
          count={period==='Hafta'?7:period==='Ajanda'?30:1} agenda={period==='Ajanda'}/>
      </>}
      {list(byDate,'Bu seçimde başka plan kaydı yok.')}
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
  const familyView =
    growth && source ? (
      <>
        <Btn compact label="Aileye dön" on={() => diary(false)} />
        <Growth key={active || 'all'} journal={source} demo={demo} initial={active} />
      </>
    ) : (
      <>
        <Line><Glyph name="people-outline" color={c.accent} size={30}/><T kind="title">Üyeler</T></Line>
        <T>
          {familyName || 'Ailem'} · {profiles.length} öğrenci
        </T>
        <Btn label="Aile geneli" selected={!active} on={() => select(null)} />
        <Box>
          {profiles.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active === p.id }}
              onPress={() => select(p.id)}
              style={{ minHeight: 54, justifyContent: 'center' }}
            >
              <Line>
                <Avatar {...avatar(book,p.id)}/>
                <View style={{ flex: 1 }}>
                  <T bold>{p.display_name}</T>
                  <T kind="small" color={c.muted}>
                    {p.grade_level}. sınıf
                  </T>
                </View>
                <Glyph name={active === p.id ? 'checkmark-circle' : 'ellipse-outline'} color={c.green} />
              </Line>
            </Pressable>
          ))}
        </Box>
        <Box><T kind="section">Ebeveynler</T>{members.map(m=><T key={m.id}>{m.label} · {m.owner?'Aile yöneticisi':'Ebeveyn'}</T>)}
        {store.invite&&members.some(m=>m.self&&m.owner)&&<Btn label="İkinci ebeveyni davet et" on={()=>dialog('Ebeveyn daveti')}/>}</Box>
        {active&&bookReady&&<Btn label="Avatar ve renk seç" icon="color-palette-outline" on={()=>{editAvatar(active);dialog('Avatar ve renk')}}/>}
        {schoolButton}
        <Btn label="Yarışmalar" icon="trophy-outline" disabled={!demo&&!familyId} on={()=>dialog('Yarışmalar')}/>
        {store.add && members.some((m) => m.self && m.owner) && (
          <Btn label="Öğrenci ekle" on={() => dialog('Öğrenci ekle')} />
        )}
        {source && (
          <Btn
            label="Gelişim günlüğü ve öğretmen görüşmesi"
            icon="journal-outline"
            on={() => diary(true)}
          />
        )}
        {!!members.length && (
          <Box>
            <T bold>Aile üyeleri</T>
            {members.map((m) => (
              <T key={m.id}>{m.label}</T>
            ))}
            <T kind="small">Görev ayrıntılarından sorumlu seçebilirsin.</T>
          </Box>
        )}
        <Btn label="Hatırlatmalar" icon="notifications-outline" on={() => dialog('Hatırlatmalar')} />
      </>
    );
  const profileView = (
    <>
      <Line><Glyph name="person-circle" size={44} color={c.accent}/>
        <View style={{flex:1}}><T kind="title">Ayarlar</T><T kind="small">{demo?'Deneme modu · Bu oturum':familyName||'Aile hesabı'}</T></View>
      </Line>
      <T kind="section">Tercihler</T>
      <Box>
        <MenuRow icon="moon-outline" title="Görünüm" value={mode} on={()=>dialog('Görünüm')}/>
        {bookReady&&<MenuRow icon="options-outline" title="Ana sayfam" on={()=>dialog('Ana sayfam')}/>}
        <MenuRow icon="notifications-outline" title="Hatırlatmalar" on={()=>dialog('Hatırlatmalar')}/>
      </Box>
      <T kind="section">Ailem ve kayıtlarım</T>
      <Box>
        <MenuRow icon="people-outline" title="Öğrenci profilleri" on={()=>go(3)}/>
        <MenuRow icon="compass-outline" title="Fırsat radarı" on={()=>dialog('Fırsat radarı')}/>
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
  return (
    <View {...edgeBack} style={{ flex: 1, backgroundColor: c.bg }}>
      {tab === 2 && loaded ? (
        <Inbox
          schoolImport={mode=>{setSchoolMode(mode);dialog(mode==='weekly'?'Ders programı':'Akademik takvim')}}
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
        <ScrollView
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
              ? familyView
              : tab === 4
                ? profileView
                : loaded
                  ? tab === 0
                    ? todayView
                    : planView
                  : null}
        </ScrollView>
      )}
      <View style={{zIndex:2}}>
        {!rows.some(r=>r.details?.sourceKey)&&tab===0&&<Box>
          <T bold>İlk adımını birlikte atalım</T>
          <T kind="small">Akademik takvim, ders programı veya bir okul duyurusu ekle.</T>
          <Btn primary label="↓ Inbox + ile başla" icon="add-circle-outline" on={()=>go(2)}/>
        </Box>}
        {undo&&tab!==2&&<Completion key={undo.id} category={undo.category} title={undo.sanitized_text}
          onUndo={()=>toggle({...undo,status:'completed'})}
          onClose={()=>{remember(undefined);say('')}}/>}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: c.surface,
          paddingVertical: 7,
          borderTopLeftRadius: 22,
          borderTopRightRadius: 22,
          borderTopWidth: 1,
          borderColor: c.border,
        }}
      >
        {tabs.map((label, i) => (
          <Pressable
            key={i}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === tab }}
            accessibilityLabel={i === 2 ? 'Inbox, duyuru ekle' : label}
            onPress={() => {
              if (tab !== i) {go(i);if(i===1){view('Hafta');setDay(today);}}
              else top();
            }}
            style={({ pressed }) => ({
              flex: 1, marginHorizontal: 3, borderRadius: 19, minHeight: 54,
              alignItems: 'center', justifyContent: 'center', gap: 3,
              backgroundColor: tab === i && i !== 2 ? c.sage : 'transparent',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {i === 2 ? (
              <View style={{
                width: 46, height: 46, borderRadius: 23, marginTop: -12,
                alignItems: 'center', justifyContent: 'center',
                backgroundColor: tab === i ? c.hero : c.accent,
                borderWidth: 3, borderColor: c.surface,
              }}>
                <Glyph name={icons[i]} color={tab === i ? c.white : c.onAccent} size={30} />
              </View>
            ) : (
              <Glyph name={icons[i]} color={tab === i ? c.ink : c.muted} size={23} />
            )}
            <T kind="tiny" bold={i === 2 || tab === i} color={i === 2 || tab === i ? c.ink : c.muted}>
              {label}
            </T>
          </Pressable>
        ))}
      </View>
      </View>
      {!!sheet && (
        <Sheet title={sheet} close={() => dialog('')}>
          {sheet==='Gizlilik politikası'?<Legal/>:sheet==='Destek'?<Legal support/>:sheet==='Hesabımı sil'&&owner?<DeleteAccount owner={owner}/>:sheet==='Yarışmalar'?<Competitions familyId={familyId} profiles={profiles} initial={active} demo={demo}
            addToCalendar={async items=>{await store.save(items);const next=await store.list();show(next);if(!demo)void syncUpcoming(next).catch(()=>{});}}/>
          :sheet==='Yaklaşan bildirimler'?<>
            <T>Bugün ve yarın</T>
            {!near.length&&<State text="Bugün veya yarın için yaklaşan kayıt yok."/>}
            {near.map(r=><MenuRow key={r.id} icon={glyphs[r.category]||'calendar-outline'} title={r.sanitized_text}
              value={r.due_date===today?'Bugün':r.due_date===offset(today,1)?'Yarın':'Devam ediyor'} on={()=>calendar(r.due_date!)}/>)}
            {!demo&&Platform.OS!=='web'&&<Btn label="Bildirimlere izin ver" on={()=>run(async()=>{
              try{if(await enablePush()){await syncUpcoming(rows);say('Sunucu bildirimleri açıldı.');}else if(await syncUpcoming(rows,true)){say('Yerel hatırlatmalar açıldı.');}else{say('Bildirim izni gerekiyor. iPhone ayarlarından açabilirsin.');}}catch(e){say(e instanceof Error?e.message:'Bildirimler açılamadı.');return;}

            })}/>}
            <Btn compact label="Hatırlatma ayarları" on={()=>dialog('Hatırlatmalar')}/>
          </>:sheet==='Ebeveyn daveti'?<>
            <T>Davet edeceğin ebeveynin giriş yapacağı e-posta adresini yaz.</T>
            <Field label="E-posta" value={inviteEmail} onChangeText={setInviteEmail} autoCapitalize="none" keyboardType="email-address"/>
            <Btn label="Davet kodu oluştur" disabled={busy} on={()=>run(async()=>{if(store.invite)setInviteCode(await store.invite(inviteEmail.trim()))})}/>
            {!!inviteCode&&<><T>Davet kodu 7 gün geçerli. Diğer ebeveyn hesabına giriş yaptıktan sonra Aileye katıl alanına bu kodu girebilir.</T><Text selectable style={{color:c.ink}}>{inviteCode}</Text></>}
          </>:sheet==='Görünüm'?<>
            {(['Sistem','Açık','Koyu'] as const).map(m=><Btn key={m} label={m} selected={mode===m} on={()=>setMode(m)}/>)}
          </>:sheet==='Ana sayfam'?<>
            <T kind="small">Bugünün planı her zaman görünür. Diğer bölümleri seç.</T>
            {sections.map((label,i)=><Btn key={label} selected={enabled(i)} label={label}
              icon={enabled(i)?'checkmark-circle':'ellipse-outline'}
              on={()=>void persist({...book,hidden:enabled(i)?[...hidden,label]:hidden.filter(v=>v!==label)})}/>)}
            <Btn compact label="Tümünü göster" on={()=>void persist({...book,hidden:[]})}/>
          </>:sheet==='Avatar ve renk'?<>
            <Line><Avatar {...currentAvatar}/><T kind="section">{name(avatarId)}</T></Line>
            <Line wrap>{symbols.map((label,symbol)=><Btn key={label} label={label} selected={symbol===currentAvatar.symbol} on={()=>updateAvatar({...currentAvatar,symbol})}/>)}</Line>
            <Line wrap>{tints.map((color,tint)=><Pressable key={color} accessibilityRole="button" accessibilityLabel={tintNames[tint]} accessibilityState={{selected:tint===currentAvatar.tint}} onPress={()=>updateAvatar({...currentAvatar,tint})}
              style={{backgroundColor:color,width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'}}>
              {tint===currentAvatar.tint&&<Glyph name="checkmark" color={c.onAccent}/>}
            </Pressable>)}</Line>
          </>:['Okul ve ders programı','Ders programı','Akademik takvim'].includes(sheet) ? (
            <SchoolEditor mode={schoolMode} book={book} students={profiles} initial={active} today={today} demo={demo}
              save={async next=>{
                if(!await persist(next))return false;
                dialog('');say('Okul bilgileri takvime kaydedildi.');top();return true;
              }}/>
          ) : sheet === 'Fırsat radarı' ? (
            <><Btn label="Katıldığımız yarışmalar" icon="trophy-outline" on={()=>dialog('Yarışmalar')}/><Radar today={today} grade={profiles.find(p=>p.id===active)?.grade_level}
              add={(title,date)=>{go(1);create(true);edit([{title,date:date||today,category:'Hatırlatma',child_id:active}]);}}/></>
          ) : sheet === 'Öğrenci seç' ? (
            <>
              {[{ id: null, display_name: 'Aile geneli' }, ...profiles].map((p) => (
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
          ) : sheet === 'Öğrenci ekle' ? (
            <>
              <Field label="Takma ad" value={newName} maxLength={80} onChangeText={setName} />
              <Line wrap>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <Btn key={n} label={n + '. sınıf'} selected={grade === n} on={() => setGrade(n)} />
                ))}
              </Line>
              <Btn
                primary
                disabled={!grade || !newName.trim() || busy}
                label="Kaydet"
                on={() => {
                  dialog('');
                  run(async () => {
                    await store.add?.(newName, grade);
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
                <T bold>Sabah özeti · 08.00</T>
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
        <Sheet scrollEnabled={canScroll} title={focus.sanitized_text} close={() => {allowScroll(true);detail(undefined)}}>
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
              {(alarmTime || alarms.includes(focus.id)) && (
                <Btn
                  label={
                    alarms.includes(focus.id)
                      ? 'Hatırlatmayı kaldır'
                      : (demo ? 'Hatırlatmayı dene' : 'Hatırlat') +
                        ' · ' +
                        new Date(alarmTime! + 10800000).toISOString().slice(0, 16).replace('T', ' ')
                  }
                  on={() => {
                    detail(undefined);
                    run(async () => {
                      const id = focus.id;
                      if (alarms.includes(id)) {
                        if (!demo) await cancelReminder(id);
                        setAlarms((a) => a.filter((v) => v !== id));
                        say('Hatırlatma kaldırıldı.');
                      } else if (demo || (await scheduleReminder(id, alarmTime!))) {
                        setAlarms((a) => [...a, id]);
                        say(demo ? 'Önizleme · Bildirim gönderilmez.' : 'Hatırlatma kuruldu.');
                      } else say('Bildirim iznini kontrol et.');
                    });
                  }}
                />
              )}
              {!!members.length && store.assign && (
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
          <Btn
            primary
            label={focus.status === 'completed' ? 'Geri al' : 'Tamamla'}
            on={() => toggle(focus)}
          />
        </Sheet>
      )}
    </View>
  );
}
function DateField({ initial, change }: { initial: string | null; change: (v: string | null) => void }) {
  const [value, set] = useState(initial && initial !== 'invalid' ? dayLabel(initial) : '');
  return (
    <Field
      label="Tarih · GG.AA.YYYY"
      value={value}
      onChangeText={(v) => {
        set(v);
        change(v.trim() ? asISO(v) || 'invalid' : null);
      }}
    />
  );
}
