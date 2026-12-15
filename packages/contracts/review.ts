import { offset } from './calendar.ts';
import type { Analysis, Row, Selection } from './semantic.ts';

const days = ['pazar','pazartesi','salı','çarşamba','perşembe','cuma','cumartesi'];
export function weekdayOptions(day: string, today: string) {
  const delta = (days.indexOf(day) - new Date(today).getUTCDay() + 7) % 7;
  return [offset(today, delta), offset(today, delta + 7)];
}

export function reviewNotice(doc: Analysis, source: string) {
  const s = source.toLocaleLowerCase('tr').replace(/\s+/g,' ');
  const actions = [...doc.actions];
  const matches = days.filter(day => new RegExp('(?:^|\\s)' + day + '(?=\\s|[.,!]|$)').test(s));
  const relative = matches.length === 1 && !/\d{1,2}[./-]\d|\d+\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)/.test(s);
  const trip = /gezi/.test(s) && !/iptal|ertelen|yapılmay|gezi yok/.test(s) && !doc.scheduleChanges.length;
  if (trip && /yedek kıyafet[^.!?]{0,35}(alsın|getirsin|getirme(?:leri|niz)|hazırla)/.test(s)
    && !/yedek kıyafet[^.!?]*(gerek yok|gerekm|istemiyor|zorunda değil)/.test(s)
    && !actions.some(a => a.category === 'Malzeme' || /kıyafet/i.test(a.title))) {
    actions.push({title:'Yedek kıyafet hazırla', category:'Malzeme', date:null});
  }
  const weekday = relative && !doc.scheduleChanges.length &&
    actions.filter(a => a.category === 'Etkinlik').length === 1 ? matches[0] : undefined;
  return {weekday, actions: actions.map(a => {
    if (weekday && a.category === 'Etkinlik') return {...a,date:null,end:undefined};
    if (trip && weekday && a.category === 'Ödeme' && !/kadar|son ödeme|en geç/.test(s))
      return {...a,date:null,end:undefined,deadline:undefined};
    return a;
  })};
}

export function overlaps(a: Selection, rows: Row[]) {
  return rows.filter(r => a.date && !a.cancel && r.id !== a.target && r.status === 'confirmed'
    && (!a.child_id || !r.child_id || r.child_id === a.child_id)
    && r.due_date && r.due_date <= (a.end || a.date) && (r.end_date || r.due_date) >= a.date
    && ['Etkinlik','Toplantı','Sınav'].includes(r.category)
    && ['Etkinlik','Toplantı','Sınav'].includes(a.category));
}

export function repeated(rows: Row[], child: string|null, sourceKey: string, category: string) {
  return rows.some(r => r.status !== 'dismissed' && (r.child_id ?? null) === child &&
    r.category === category && r.details?.sourceKey === sourceKey);
}
