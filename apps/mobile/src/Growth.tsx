import { useColors } from './Design';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  meetingQuestions,
  meetingExamples,
  areas,
  cleanNote,
  domains,
  history,
  sameEntry,
  type Area,
  type ChildProfile,
  type NewObservation,
  type Observation,
} from '../../../packages/contracts/growth';
import { dayLabel, offset } from '../../../packages/contracts/calendar';
import { asISO } from '../../../packages/contracts/inbox';

export type Journal = {
  profiles: ChildProfile[];
  latest: (child: string, area: Area, from: string, to: string) => Promise<Observation[]>;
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
    latest: async (id, area, from, to) =>
      history(items, id, area, from)
        .filter((row) => row.observed_on <= to)
        .slice(0, 1),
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
}: {
  journal: Journal;
  demo: boolean;
  initial?: string | null;
}) {
  const c = useColors(),
    s = styles(c);
  const [child, choose] = useState(initial || journal.profiles[0]?.id);
  const [domain, select] = useState<Area | null>(null);
  const [entries, show] = useState<Observation[]>([]);
  const [meeting, setMeeting] = useState<{
    child: string;
    from: string;
    to: string;
    rows: Observation[];
  } | null>(null);
  const [days, range] = useState(7);
  const [editing, compose] = useState(false),
    [note, write] = useState(''),
    [date, setDate] = useState('');
  const [confirm, ask] = useState(''),
    [message, say] = useState('');
  const [busy, lock] = useState(false),
    [failed, fail] = useState(false),
    [more, hasMore] = useState(false);
  const working = useRef(false);
  const profile = journal.profiles.find((p) => p.id === child);
  const today = localDay();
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
    show([]);
    hasMore(false);
    void run(() => load());
  }, [child, journal]);
  if (!profile) return <Text style={s.body}>Gözlem eklemek için önce çocuk profili oluştur.</Text>;
  const visible = history(entries, child, domain, days ? offset(today, 1 - days) : '');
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
      {busy && <ActivityIndicator color="#0F2B4C" />}
      {!!message && (
        <Text accessibilityRole="alert" style={s.note}>
          {message}
        </Text>
      )}
    </>
  );
  if (meeting && meeting.child === profile.id)
    return (
      <View style={s.stack}>
        <Chip label="Günlüğe dön" tap={() => setMeeting(null)} />
        <Text style={s.title}>Öğretmen görüşmesi</Text>
        <Text style={s.label}>
          {profile.display_name} · {dayLabel(meeting.from)} – {dayLabel(meeting.to)}
        </Text>
        <Text style={s.body}>
          Her alandaki son notun ve öğretmene sorabileceğin sorular. Notların paylaşılmaz.
        </Text>
        {!meeting.rows.length && (
          <Text style={s.body}>
            Son 30 günde not yok. Görüşmeye aşağıdaki sorularla başlayabilirsin.
          </Text>
        )}
        {domains.map((area) => {
          const row = meeting.rows.find((item) => item.domain === area);
          return (
            <View key={area} style={[s.card, { paddingBottom: 16, borderLeftColor: areas[area].color }]}>
              <Text style={s.kicker}>
                {areas[area].label}
                {row ? ' · ' + dayLabel(row.observed_on) : ''}
              </Text>
              {row && <Text style={s.text}>{row.note}</Text>}
              <Text style={s.label}>{meetingQuestions[area]}</Text>
            </View>
          );
        })}
      </View>
    );
  if (editing && domain)
    return (
      <View style={s.stack}>
        <Text style={s.title}>Gözlem ekle</Text>
        <Text style={s.body}>
          {profile.display_name} · {profile.grade_level}. sınıf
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
        <Text style={s.label}>Ne gözlemledin?</Text>
        {!note &&
          areas[domain].examples.map((text) => <Chip key={text} label={text} tap={() => write(text)} />)}
        <TextInput
          accessibilityLabel="Gözlem notu"
          placeholder="Kısa bir örnek yaz…"
          multiline
          maxLength={280}
          editable={!busy}
          value={note}
          onChangeText={write}
          style={[s.field, { minHeight: 108, textAlignVertical: 'top' }]}
        />
        <Text style={s.body}>{note.length}/280 · İsim, iletişim veya sağlık bilgisi ekleme.</Text>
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
        <TextInput
          accessibilityLabel="Gözlem tarihi"
          placeholder="GG.AA.YYYY"
          style={s.field}
          value={date}
          editable={!busy}
          onChangeText={setDate}
        />
        {(!iso || iso > today) && (
          <Text style={s.note}>Geçerli bir tarih gir. İleri tarihli gözlem eklenemez.</Text>
        )}
        {feedback}
        <Chip
          label="Gözlemi kaydet"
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
              range(0);
              await load();
              say('Gözlem kaydedildi.');
            })
          }
        />
        <Chip label="Vazgeç" disabled={busy} tap={close} />
      </View>
    );
  return (
    <View style={s.stack}>
      <Text style={s.title}>Gelişim günlüğü</Text>
      <Text style={s.body}>
        {demo
          ? 'Örnek profiller · Sayfa yenilenince kayıtlar sıfırlanır.'
          : 'Bu notları yalnızca sen görebilirsin.'}
      </Text>
      <View style={s.row}>
        {journal.profiles.map((p) => (
          <Chip
            key={p.id}
            label={p.display_name + ' · ' + p.grade_level + '. sınıf'}
            active={child === p.id}
            disabled={busy}
            tap={() => {
              choose(p.id);
              select(null);
              ask('');
              say('');
            }}
          />
        ))}
      </View>
      <Chip
        label="Öğretmen görüşmesine hazırlan · Son 30 gün"
        disabled={busy}
        tap={() =>
          run(async () => {
            ask('');
            const to = localDay(),
              from = offset(to, -29);
            const rows = await meetingExamples(child, from, to, (area) =>
              journal.latest(child, area, from, to),
            );
            setMeeting({ child, from, to, rows });
          })
        }
      />
      <Text style={s.label}>Bir alan seç</Text>
      <View style={s.row}>
        {domains.map((a) => (
          <Pressable
            key={a}
            accessibilityRole="button"
            accessibilityState={{ selected: a === domain }}
            onPress={() => {
              select(domain === a ? null : a);
              ask('');
              say('');
            }}
            style={[
              s.tile,
              {
                backgroundColor: c.bg === '#111D1A' ? c.sage : areas[a].color,
                borderColor: domain === a ? '#0F2B4C' : 'transparent',
              },
            ]}
          >
            <Text style={s.label}>{areas[a].label}</Text>
          </Pressable>
        ))}
      </View>
      {domain && (
        <View style={s.idea}>
          <Text style={[s.kicker, { color: c.accent }]}>Bugün birlikte konuşun</Text>
          <Text style={s.question}>{areas[domain].idea}</Text>
        </View>
      )}
      <Chip label="＋ Gözlem ekle" active disabled={busy} tap={() => open(domain || 'academic')} />
      <View style={s.row}>
        {[7, 30, 0].map((n) => (
          <Chip
            key={n}
            label={n ? 'Son ' + n + ' gün' : 'Tümü'}
            active={days === n}
            tap={() => {
              range(n);
              ask('');
            }}
          />
        ))}
      </View>
      <Text style={s.label}>{domain ? areas[domain].label + ' gözlemler' : 'Tüm alanlar'}</Text>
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
          {confirm === item.id ? (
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
          )}
        </View>
      ))}
      {more && (
        <Chip label="Önceki notları yükle" disabled={busy} tap={() => run(() => load(entries.length))} />
      )}
      {domain && <Chip label="Tüm alanları göster" tap={() => select(null)} />}
    </View>
  );
}
const styles = (c: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    stack: { gap: 13 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tile: { width: '48%', flexGrow: 1, padding: 17, borderWidth: 2, borderRadius: 17 },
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
    idea: { backgroundColor: c.hero, gap: 8, padding: 20, borderRadius: 20 },
    question: { fontSize: 20, lineHeight: 27, fontFamily: 'InterBold', color: 'white' },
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
    note: { color: c.danger, fontSize: 14, fontFamily: 'InterBold' },
  });
