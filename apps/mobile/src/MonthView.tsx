import { useColors } from './Design';
import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { monthGrid, offset, dayLabel } from '../../../packages/contracts/calendar';
import type { Entry } from './Planner';
const months = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split(' ');
export function MonthView({
  rows,
  today,
  picked,
  select,
}: {
  rows: Entry[];
  today: string;
  picked: string;
  select: (day: string) => void;
}) {
  const c = useColors(),
    css = styles(c);
  const [month, setMonth] = useState((picked || today).slice(0, 7));
  const grid = monthGrid(month);
  function move(direction: number) {
    const next = offset(month + '-01', direction < 0 ? -1 : 31).slice(0, 7);
    setMonth(next);
    select(next + '-01');
  }
  const dates = new Map<string, number>();
  for (const row of rows)
    if (row.due_date)
      for (const d of grid) {
        if (row.due_date <= d && d <= (row.end_date || row.due_date))
          dates.set(d, Math.max(dates.get(d) || 0, row.category === 'Sınav' ? 2 : 1));
      }
  return (
    <View style={css.card}>
      <View style={css.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Önceki ay"
          style={css.arrow}
          onPress={() => move(-1)}
        >
          <Text style={css.big}>‹</Text>
        </Pressable>
        <Text style={css.title}>
          {months[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki ay"
          style={css.arrow}
          onPress={() => move(1)}
        >
          <Text style={css.big}>›</Text>
        </Pressable>
      </View>
      <View style={css.bar}>
        {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((x) => (
          <Text key={x} style={css.week}>
            {x}
          </Text>
        ))}
      </View>
      {[0, 7, 14, 21, 28, 35]
        .filter((i) => i < 35 || grid[i].startsWith(month))
        .map((i) => (
          <View key={i} style={css.bar}>
            {grid.slice(i, i + 7).map((day) => {
              const chosen = picked === day,
                mark = dates.get(day);
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                  accessibilityLabel={dayLabel(day) + (mark === 2 ? ' sınav' : mark ? ' görev' : '')}
                  style={[css.day, day === today && css.current, chosen && css.active]}
                  onPress={() => {
                    setMonth(day.slice(0, 7));
                    select(chosen ? '' : day);
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      fontFamily: 'InterBold',
                      color: chosen ? 'white' : day.startsWith(month) ? c.ink : c.muted,
                    }}
                  >
                    {Number(day.slice(8))}
                  </Text>
                  <View
                    style={[
                      css.dot,
                      {
                        backgroundColor:
                          mark === 2 ? '#D06928' : mark ? (chosen ? 'white' : '#0F2B4C') : 'transparent',
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        ))}
      <View style={css.bar}>
        <Text style={css.key}>
          <Text style={{ color: c.gold }}>● Sınav</Text> ● Görev
        </Text>
        <Pressable
          accessibilityRole="button"
          style={css.jump}
          onPress={() => {
            setMonth(today.slice(0, 7));
            select(today);
          }}
        >
          <Text style={css.key}>Bugün</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={css.jump} onPress={() => select('')}>
          <Text style={css.key}>Tüm tarihler</Text>
        </Pressable>
      </View>
    </View>
  );
}
const styles = (c: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 20,
      padding: 10,
    },
    bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    big: { fontSize: 30, color: c.green },
    title: { fontSize: 19, fontFamily: 'Nunito', color: c.ink },
    week: { flex: 1, textAlign: 'center', fontSize: 12, color: c.muted, paddingVertical: 7 },
    day: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 13,
      minHeight: 48,
      gap: 3,
    },
    current: { backgroundColor: c.sage },
    active: { backgroundColor: c.hero },
    dot: { height: 5, width: 5, borderRadius: 3 },
    jump: { paddingVertical: 13, paddingHorizontal: 3 },
    key: { fontSize: 13, color: c.green, fontFamily: 'InterBold' },
  });
