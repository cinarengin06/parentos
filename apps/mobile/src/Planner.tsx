import { Archive } from './Archive';
import React, { useEffect, useState, useRef } from 'react';
import { Image, View, Text, ScrollView, Pressable, AppState, Platform, RefreshControl } from 'react-native';
import { Btn, T, Box, State, Sheet, Line, Field, useColors, glyphs } from './Design';
import { Glyph } from './Glyph';
import { Growth, sampleJournal, type Journal } from './Growth';
import { Inbox } from './Inbox';
import { Radar } from './Radar';
import { requireOptionalNativeModule } from 'expo';
import { sharedText } from '../../../packages/contracts/incoming';
const receiver = Platform.OS === 'web' ? null :
  requireOptionalNativeModule<{incoming?: () => Promise<string|null>}>('NoticeReader');
import { MonthView } from './MonthView';
import { briefEnabled, syncBrief } from './reminders';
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
  members?: () => Promise<Member[]>;
  assign?: (id: string, user: string | null) => Promise<void>;
  add?: (name: string, grade: number) => Promise<void>;
};
const tabs = ['Bugün', 'Plan', 'Inbox', 'Aile', 'Profil'],
  icons = ['home', 'calendar-outline', 'scan-outline', 'people-outline', 'person-circle-outline'];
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
  owner?: string;
  store: Store;
  demo?: boolean;
  journal?: Journal;
  exit?: () => void;
  familyName?: string;
  first?: boolean;
};
export function Planner({ owner, store, demo = false, journal, exit, familyName, first }: Props) {
  const c = useColors(),
    scroll = useRef<ScrollView>(null),
    lock = useRef(false);
  const [sample] = useState(() => (demo ? sampleJournal() : undefined)),
    source = journal || sample,
    profiles = source?.profiles || [];
  const [tab, setTab] = useState(first ? 2 : 0),
    [active, select] = useState<string | null>(null),
    [rows, show] = useState<Row[]>([]);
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
  function go(n: number) {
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
    view(date ? 'Gün' : 'Ajanda');
  }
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
    detail(undefined);
    void run(async () => {
      const done = r.status === 'completed';
      await store.change(r.id, done ? 'confirmed' : 'completed');
      if (demo) setAlarms((a) => a.filter((i) => i !== r.id));
      await load();
      say(done ? 'Bekleyenlere taşındı.' : 'Tamamlandı.');
      if (!done) remember(r);
    });
  }
  async function save(items: Selection[]) {
    const n = await store.save(items);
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
    select(null);
    calendar();
    say((n ? n + ' kayıt işlendi.' : 'Bu kayıtlar zaten planında.') + warning);
    try {
      await load();
    } catch {
      error(true);
      say('Kaydedildi. Planı yenile.');
    }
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
                  <T bold>{r.sanitized_text}</T>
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
            mark = open.some((r) => onDay(r, d));
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={dayLabel(d) + (mark ? ' · Kayıt var' : '')}
              accessibilityState={{ selected }}
              onPress={() => (tab === 0 ? calendar(d) : setDay(d))}
              style={{
                flex: 1,
                minHeight: 62,
                paddingVertical: 7,
                borderRadius: 13,
                alignItems: 'center',
                backgroundColor: selected ? c.hero : c.surface,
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
                  backgroundColor: mark ? (selected ? c.accent : c.gold) : 'transparent',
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
      <Line>
        <View style={{flex:1}}>
          <T kind="title">{new Date(now+10800000).getUTCHours()<12?'Günaydın':'Merhaba'}{familyName && familyName!=='Ailem'?', '+familyName:''}</T>
          <T color={c.muted} kind="small">{count?count+' iş seni bekliyor.':'Bugün için bekleyen iş yok.'}</T>
        </View>
        {icon('notifications-outline',()=>dialog('Hatırlatmalar'),'Bildirimler')}
      </Line>
      <View style={{width:'100%',aspectRatio:3.1,borderRadius:24,overflow:'hidden'}}><Image source={require('../assets/school.jpg')} style={{width:'100%',height:'100%'}}/></View>
      <View style={{marginTop:-42,marginHorizontal:8,backgroundColor:c.surface,borderRadius:20,padding:12}}>
        <Line>
          <View style={{flex:1}}><T kind="section">Bugün</T><T kind="small">{tr(today,{day:'numeric',month:'long',weekday:'short'})}</T></View>
          {studentButton}
        </Line>
      </View>
      <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>
        {['Ödev','Sınav','Etkinlik','Ödeme'].map((k,i)=>{
          const total=open.filter(r=>r.category===k).length;
          return <Pressable key={k} accessibilityRole="button" accessibilityLabel={total+' bekleyen '+k}
            onPress={()=>{calendar();category(k)}} style={{flex:1,minWidth:65,backgroundColor:c.surface,borderRadius:17,paddingVertical:12,alignItems:'center',gap:3}}>
            <Glyph name={glyphs[k]} size={23} color={['#4459A9','#985008','#B44032','#94511E'][i]}/>
            <T kind="section">{total}</T><T kind="tiny" bold>{k}</T>
          </Pressable>
        })}
      </View>
      {heading('Bugünün planı', 'Tümü →', () => calendar())}
      {list([...urgent].sort((a,b)=>(a.due_date||'').localeCompare(b.due_date||'')||(a.details?.time||'99').localeCompare(b.details?.time||'99')).slice(0, 4), 'Bugün tamamlaman gereken bir iş yok.')}
      {heading('Önümüzdeki 7 gün', 'Takvime git', () => {
        go(1);
        view('Ay');
        setDay(today);
        category('');
        status('Bekleyen');
      })}
      {strip(today)}
      {heading('Yaklaşanlar', 'Haftalık özet', () => {
        go(1);
        report(true);
      })}
      {list(soon.slice(0, 3), 'Önümüzdeki altı günde tarihli iş yok.')}
      <Btn label="Fırsat radarı" icon="compass-outline" on={()=>dialog('Fırsat radarı')} />
      {open.some((r) => !r.due_date) && (
        <Btn
          label={open.filter((r) => !r.due_date).length + ' tarihsiz kayıt'}
          on={() => {
            calendar();
            status('Tarihsiz');
          }}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Duyuru ekle"
        onPress={() => go(2)}
        style={{ backgroundColor: c.sage, padding: 14, borderRadius: 18 }}
      >
        <Line>
          <Glyph name="sparkles-outline" color={c.green} />
          <View style={{ flex: 1 }}>
            <T bold>Smart Inbox</T>
            <T kind="small">Bir duyuru ekle, birlikte inceleyelim.</T>
          </View>
          <Glyph name="add-circle" color={c.green} size={34} />
        </Line>
      </Pressable>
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
      <Line wrap>
        {['Gün', 'Hafta', 'Ay', 'Ajanda'].map((p) => (
          <Btn key={p} label={p} selected={period === p} on={() => view(p)} />
        ))}
      </Line>
      {!!kind && <Line wrap>{['Bekleyen','Tamamlanan'].map(k=><Btn key={k} selected={filter===k} label={k} on={()=>{status(k);view('Ajanda')}}/>)}</Line>}
      {period === 'Ay' ? (
        <MonthView
          key={active || 'family'}
          today={today}
          rows={visible}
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
      {list(byDate)}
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
        <Line><Glyph name="people-outline" color={c.accent} size={30}/><T kind="title">Aile</T></Line>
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
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: c.sage,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <T bold color={c.green}>
                    {p.display_name[0]}
                  </T>
                </View>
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
      <Line><Glyph name="person-circle" size={42} color={c.accent}/><T kind="title">Profil ve ayarlar</T></Line>
      {demo && <T color={c.gold}>Deneme kayıtları bu oturumda saklanır.</T>}
      <Btn label="Fırsat radarı" icon="compass-outline" on={()=>dialog('Fırsat radarı')}/>
      <Box>
        <T bold>{demo ? 'Deneme modu' : familyName || 'Aile hesabı'}</T>
        <T>
          {demo
            ? 'Yalnızca örnek veri kullan. Yenilediğinde deneme verileri sıfırlanır.'
            : 'Aile planı üyelerle paylaşılır. Gözlem notlarını yalnızca sen görürsün.'}
        </T>
        <T>Cihazda analiz · Türkçe{Platform.OS !== 'web' ? ' · İsteğe bağlı Gemini' : ''}</T>
        <T>
          Ayrıca saklamadığın orijinaller inceleme bitince kaldırılır. Harici AI servisine gönderilmez.
        </T>
      </Box>
      <Btn label="Hatırlatmalar" on={() => dialog('Hatırlatmalar')} />
      <Btn label="Planı yenile" on={() => run(load)} />
      {owner && <Archive owner={owner} />}
      {exit && <Btn label={demo ? 'Girişe dön' : 'Çıkış yap'} on={exit} />}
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
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {tab === 2 && loaded ? (
        <Inbox
          incoming={incoming}
          clearIncoming={() => pending(undefined)}
          owner={owner}
          profiles={profiles}
          active={active}
          rows={rows}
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
          {!!notice && <State text={notice} error={failed} />}
          {failed && <Btn label="Yeniden dene" on={() => run(load)} />}
          {undo && <Btn label="Geri al" on={() => toggle({ ...undo, status: 'completed' })} />}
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
        {[0,2,1,3,4].map(i => (
          <Pressable
            key={i}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === tab }}
            accessibilityLabel={i === 2 ? 'Smart Inbox' : tabs[i]}
            onPress={() => {
              if (tab !== i) go(i);
              else top();
            }}
            style={{ flex:1,marginHorizontal:4,borderRadius:19,backgroundColor:tab===i?c.accent:'transparent',gap:3,alignItems:'center',justifyContent:'center',minHeight:54 }}
          >
            <Glyph name={icons[i]} color={tab === i ? c.green : c.muted} size={23} />
            <T kind="tiny" bold={tab === i} color={tab === i ? c.green : c.muted}>
              {tabs[i]}
            </T>
          </Pressable>
        ))}
      </View>
      {!!sheet && (
        <Sheet title={sheet} close={() => dialog('')}>
          {sheet === 'Fırsat radarı' ? (
            <Radar today={today} grade={profiles.find(p=>p.id===active)?.grade_level}
              add={(title,date)=>{go(1);create(true);edit([{title,date:date||today,category:'Hatırlatma',child_id:active}]);}}/>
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
        <Sheet title={focus.sanitized_text} close={() => detail(undefined)}>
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
