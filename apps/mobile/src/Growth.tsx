import { KeyboardTextInput } from "./KeyboardForm";
import {CalendarField} from './CalendarField';
import {Glyph} from './Glyph';
import { Progress, Segmented, T, useColors } from './Design';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  areas,
  cleanNote,
  domains,
  history,
  sameEntry,
  growthReport,
  type SchoolExam,
  type Area,
  type ChildProfile,
  type NewObservation,
  type Observation,
} from '../../../packages/contracts/growth';
import { dayLabel, offset } from '../../../packages/contracts/calendar';
import { asISO } from '../../../packages/contracts/inbox';
import type { Row } from '../../../packages/contracts/semantic';
import { RadarPreview } from './Radar';

export type Journal = {
  profiles: ChildProfile[];
  subscribe?: (refresh:()=>void)=>()=>void;
  list: (child: string, before: number) => Promise<Observation[]>;
  save: (item: NewObservation) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
};
export const pageSize = 25;
const localDay = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10);

export function sampleJournal(): Journal {
  const profiles = [
    { id: 'a', display_name: 'Deniz', grade_level: 6 },
    { id: 'b', display_name: 'Ekin', grade_level: 3 },
  ];
  const sample = (id: string, child_id: string, domain: Area, ago: number, note: string) => ({
    id,
    child_id,
    domain,
    observed_on: offset(localDay(), -ago),
    note,
  });
  let items: Observation[] = [
    sample('1', 'a', 'academic', 0, 'Bir kesir problemini çizerek anlattı.'),
    sample('2', 'a', 'social', 2, 'Grup sunumunda arkadaşlarının fikirlerini bir araya getirdi.'),
    sample('3', 'a', 'physical', 4, 'Birlikte bisiklet sürdük.'),
    sample('4', 'b', 'personal', 1, 'Yarın için çantasını akşamdan hazırladı.'),
  ];
  let count = 5;
  return {
    profiles,
    list: async (id, start) => history(items, id, null, '').slice(start, start + pageSize),
    save: async (item) => {
      if (items.some((row) => sameEntry(row, item))) return false;
      items.unshift({ ...item, id: String(count++) });
      return true;
    },
    remove: async (id) => {
      const size = items.length;
      items = items.filter((i) => i.id !== id);
      return items.length !== size;
    },
  };
}
function Chip({
  label,
  tap,
  active = false,
  disabled = false,
}: {
  label: string;
  tap: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  const c = useColors(),
    s = styles(c);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={tap}
      style={[s.chip, active && s.chosen, disabled && { opacity: 0.5 }]}
    >
      <Text style={[s.chipText, active && { color: 'white' }]}>{label}</Text>
    </Pressable>
  );
}
export function Growth({
  journal,
  demo,
  initial,
  plans,
  schoolExams = [],
  notesVersion = 0,
  onSelect,
  onOpenRadar,
  onNotesChanged,
}: {
  journal: Journal;
  demo: boolean;
  initial?: string | null;
  plans: Row[];
  schoolExams?: SchoolExam[];
  notesVersion?: number;
  onSelect?: (child: string) => void;
  onNotesChanged?: () => void;
  onOpenRadar?: () => void;
}) {
  const c = useColors(),
    s = styles(c);
  const [child, choose] = useState(initial || journal.profiles[0]?.id);
  const [domain, select] = useState<Area>('academic');
  const [entries, show] = useState<Observation[]>([]);
  const [editing, compose] = useState(false),
    [note, write] = useState(''),
    [date, setDate] = useState('');
  const [confirm, ask] = useState(''),
    [message, say] = useState('');
  const [busy, lock] = useState(false),
    [failed, fail] = useState(false),
    [more, hasMore] = useState(false);
  const working = useRef(false);
  const lastRead=useRef<{child:string;journal:Journal;version:number}|null>(null);
  const profile = journal.profiles.find((p) => p.id === child);
  const today = localDay();
  const [period,setPeriod]=useState('30 gün');
  const start=offset(today,1-({'7 gün':7,'30 gün':30,'1 yıl':365}[period]??30));
  const completed=growthReport(plans,schoolExams,child,journal.profiles.length===1,start,today);
  const metrics=[
    {title:'Ödev',icon:'book-outline',color:'#508EDD'},
    {title:'Etkinlik',icon:'calendar-outline',color:'#2DAF99'},
    {title:'Sınav',icon:'document-text-outline',color:'#9882DE'},
  ].map(item=>({...item,count:completed[item.title as keyof typeof completed]}));
  const total=metrics.reduce((sum,item)=>sum+item.count,0);
  const iso = asISO(date);
  const valid = !!iso && iso <= today && !!cleanNote(note) && note.length <= 280;
  async function run(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    lock(true);
    say('');
    try {
      await action();
    } catch {
      say('İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.');
    } finally {
      working.current = false;
      lock(false);
    }
  }
  async function load(start = 0) {
    if (!child) return;
    try {
      const page = await journal.list(child, start);
      show((old) => (start ? [...old, ...page] : page));
      hasMore(page.length === pageSize);
      fail(false);
    } catch {
      fail(true);
      throw new Error('READ_FAILED');
    }
  }
  useEffect(() => {
    if(!child||busy||working.current)return;
    const previous=lastRead.current;
    if(previous?.child===child&&previous.journal===journal&&previous.version===notesVersion)return;
    lastRead.current={child,journal,version:notesVersion};
    if(previous?.child!==child){show([]);hasMore(false);}
    void run(() => load());
  }, [child, journal, notesVersion, busy]);
  if (!profile) return <Text style={s.body}>Öğrenci profili eklemek için Ayarlar bölümündeki Aile üyelerini yönet alanını aç.</Text>;
  const visible = history(entries, child, null, '');
  function open(area: Area) {
    select(area);
    compose(true);
    write('');
    setDate(dayLabel(localDay()));
    say('');
    ask('');
  }
  function close() {
    compose(false);
    write('');
    say('');
  }
  const feedback = (
    <>
      {busy && <Progress label="Gelişim kayıtları yükleniyor…" />}
      {!!message && (
        <Text accessibilityRole="alert" style={s.note}>
          {message}
        </Text>
      )}
    </>
  );
  if (editing && domain)
    return (
      <View style={s.stack}>
        <Text style={s.title}>Yeni gözlem/soru ekle</Text>
        <Text style={s.body}>
          {profile.display_name} · {profile.grade_level?profile.grade_level+'. sınıf':'Sınıf belirtilmedi'}
        </Text>
        <View style={s.row}>
          {domains.map((a) => (
            <Chip
              key={a}
              label={areas[a].label}
              active={a === domain}
              disabled={busy}
              tap={() => select(a)}
            />
          ))}
        </View>
        <Text style={s.label}>Ne gözlemledin veya ne sormak istersin?</Text>
        {!note &&
          areas[domain].examples.map((text) => <Chip key={text} label={text} tap={() => write(text)} />)}
        <KeyboardTextInput
          accessibilityLabel="Gözlem notu"
          placeholder="Kısa bir örnek yaz…"
          multiline
          maxLength={280}
          editable={!busy}
          value={note}
          onChangeText={write}
          style={[s.field, { minHeight: 108, textAlignVertical: 'top' }]}
        />
        <Text style={s.body}>{note.length}/280 · Aile üyelerin bu notu görebilir. İsim, iletişim veya sağlık bilgisi ekleme.</Text>
        <View style={s.row}>
          <Chip
            label="Bugün"
            disabled={busy}
            active={iso === today}
            tap={() => setDate(dayLabel(today))}
          />
          <Chip
            label="Dün"
            disabled={busy}
            active={iso === offset(today, -1)}
            tap={() => setDate(dayLabel(offset(today, -1)))}
          />
        </View>
        <CalendarField label="Gözlem tarihi" max={today} optional={false} value={date} editable={!busy} onChangeText={setDate}/>
        {(!iso || iso > today) && (
          <Text style={s.note}>Geçerli bir tarih gir. İleri tarihli gözlem eklenemez.</Text>
        )}
        {feedback}
        <Chip
          label="Notu kaydet"
          active
          disabled={busy || !valid}
          tap={() =>
            run(async () => {
              if (!valid || !iso) return;
              const saved = await journal.save({
                child_id: child,
                domain,
                observed_on: iso,
                note: cleanNote(note),
              });
              if (!saved) {
                say('Bu gözlem aynı gün için zaten kayıtlı.');
                return;
              }
              close();
              onNotesChanged?.();
              await load();
              say('Not kaydedildi.');
            })
          }
        />
        <Chip label="Vazgeç" disabled={busy} tap={close} />
      </View>
    );
  return (
    <View style={s.stack}>
      <Text style={s.title}>Gelişim</Text>
      <Text style={s.body}>
        {demo
          ? 'Örnek profiller · Sayfa yenilenince kayıtlar sıfırlanır.'
          : 'Aile gözlemlerini ve tamamlanan okul planlarını burada takip et.'}
      </Text>
      {journal.profiles.length > 1 && (
        <View style={s.row}>
          {journal.profiles.map((p) => (
            <Chip
              key={p.id}
              label={p.display_name}
              active={child === p.id}
              disabled={busy}
              tap={() => {
                choose(p.id);
                onSelect?.(p.id);
                ask('');
                say('');
              }}
            />
          ))}
        </View>
      )}

      <Text style={s.label}>Gözlemler</Text>
      <View style={s.row}>
        {profile && <Text style={s.body}>{profile.display_name} · {profile.grade_level?profile.grade_level+'. sınıf':'Sınıf belirtilmedi'}</Text>}
      </View>
      {feedback}
      {failed && <Chip label="Yeniden yükle" tap={() => run(() => load())} />}
      {!busy && !failed && !visible.length && (
        <Text style={s.body}>
          {more ? 'Yüklenen notlarda eşleşme yok.' : 'Bu seçim için henüz bir gözlem yok.'}
        </Text>
      )}
      {visible.map((item) => (
        <View key={item.id} style={[s.card, { borderLeftColor: areas[item.domain].color }]}>
          <Text style={s.kicker}>
            {dayLabel(item.observed_on)} · {areas[item.domain].label}
          </Text>
          <Text style={s.text}>{item.note}</Text>
          {item.canRemove!==false&&(confirm === item.id ? (
            <>
              <Text style={s.note}>Bu gözlem kalıcı olarak silinsin mi?</Text>
              <View style={s.row}>
                <Chip label="Vazgeç" disabled={busy} tap={() => ask('')} />
                <Chip
                  label="Evet, sil"
                  disabled={busy}
                  tap={() =>
                    run(async () => {
                      const removed = await journal.remove(item.id);
                      onNotesChanged?.();
                      ask('');
                      await load();
                      say(removed ? 'Gözlem silindi.' : 'Gözlem bulunamadı.');
                    })
                  }
                />
              </View>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Gözlemi sil"
              style={{ alignSelf: 'flex-start', paddingVertical: 10 }}
              disabled={busy}
              onPress={() => ask(item.id)}
            >
              <Text style={s.note}>Sil</Text>
            </Pressable>
          ))}
        </View>
      ))}
      {more && (
        <Chip label="Önceki notları yükle" disabled={busy} tap={() => run(() => load(entries.length))} />
      )}
      <Text style={s.body}>Veli toplantısına hazırlanmak için buraya günlük gibi notlar yazabilirsin. Öğretmene sormak istediklerini de ekleyebilirsin.</Text>
      <Chip label="Yeni gözlem/soru ekle" active disabled={busy} tap={() => open('academic')} />
      <View style={s.reportCard}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Glyph name="stats-chart-outline" color={c.accent}/>
          <T kind="section">Gelişim raporu</T>
        </View>
        <Segmented compact values={['7 gün','30 gün','1 yıl']} value={period} onChange={setPeriod}/>
        <T kind="tiny" color={c.muted}>Plan tarihine göre · {dayLabel(start)} – {dayLabel(today)}</T>
        <T kind="tiny" color={c.muted}>Tarihi geçen sınavlar rapora dahil edilir.</T>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          <T kind="title">{total}</T>
          <T kind="small">{total?'ödev, etkinlik ve sınav tamamlandı':'Bu dönemde tamamlanan kayıt yok.'}</T>
        </View>
        {metrics.map(item=><View key={item.title} style={{flexDirection:'row',gap:10,alignItems:'center'}}>
          <View style={{padding:8,borderRadius:12,backgroundColor:item.color+'22'}}>
            <Glyph name={item.icon} color={c.night?c.inverse:item.color} size={19}/>
          </View>
          <View style={{flex:1,gap:5}}>
            <View style={{flexDirection:'row',justifyContent:'space-between'}}>
              <T kind="small">{item.title}</T><T bold>{item.count}</T>
            </View>
            <View accessible={false} style={{height:7,borderRadius:4,backgroundColor:c.sage}}>
              <View style={{height:7,borderRadius:4,backgroundColor:item.color,width:total?`${100*item.count/total}%`:'0%'}}/>
            </View>
          </View>
        </View>)}
      </View>
      <View style={{gap:8}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <Text style={s.label}>Fırsat radarı</Text>
          {onOpenRadar&&<Chip label="Tümünü gör" tap={onOpenRadar}/>}
        </View>
        <RadarPreview today={today} grade={profile.grade_level||undefined}/>
      </View>
    </View>
  );
}
const styles = (c: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    stack: { gap: 13 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      backgroundColor: c.sage,
      maxWidth: '100%',
    },
    chosen: { backgroundColor: c.hero },
    chipText: { color: c.green, fontFamily: 'InterBold', fontSize: 15, lineHeight: 21 },
    title: { fontSize: 28, fontFamily: 'Nunito', letterSpacing: -0.9, color: c.ink },
    label: { fontSize: 17, fontFamily: 'Nunito', color: c.ink },
    body: { fontSize: 15, lineHeight: 22, color: c.muted },
    field: {
      backgroundColor: c.surface,
      color: c.ink,
      fontSize: 17,
      borderRadius: 16,
      borderColor: c.border,
      borderWidth: 1,
      padding: 15,
    },
    kicker: { fontSize: 14, color: c.green, fontFamily: 'Nunito' },
    text: { fontSize: 17, lineHeight: 24, color: c.ink },
    card: {
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 16,
      paddingBottom: 6,
      gap: 8,
      borderLeftWidth: 7,
    },
    reportCard: { backgroundColor: c.surface, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: c.border },
    note: { color: c.danger, fontSize: 14, fontFamily: 'InterBold' },
  });
