import {offset} from '../../../packages/contracts/calendar';

export const weekdays = ['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
export const types = ['Sınav','Tatil','Toplantı','Etkinlik','Dönem','Gezi','Kayıt','Diğer'];
export type Student = {id:string; display_name:string; grade_level:number};
type Lesson = {day:number; time:string; title:string; prep:string};
type Event = {from:string; to:string; kind:string; title:string};
import type {SchoolMeal} from '../../../packages/contracts/semantic';
export type School = {meals?:SchoolMeal[];school:string; section:string; teacher:string; from:string; to:string; lessons:Lesson[]; events:Event[]};
export type Book = {hidden?:string[]; avatars?:Record<string,{symbol:number;tint:number}>;schools:Record<string,School>; date:string; done:string[]};
export const emptyBook = ():Book => ({schools:{}, date:'', done:[]});
export function blank(today:string):School {
  const year = Number(today.slice(0,4)) - (today.slice(5,7)<'08'?1:0);
  return {school:'',section:'',teacher:'',from:year+'-09-01',to:(year+1)+'-06-30',lessons:[],events:[]};
}
export function iso(input:string){
  const s=input.trim().replace(/^(\d\d)[./](\d\d)[./](\d{4})$/, '$3-$2-$1');
  if(!/^20\d\d-\d\d-\d\d$/.test(s)||!Number.isFinite(Date.parse(s))||offset(s,0)!==s) throw Error('Tarihi GG.AA.YYYY biçiminde gir.');
  return s;
}
export function parseLines(text:string, weekly:boolean) {
  const lessons:Lesson[]=[], events:Event[]=[];
  const seen = new Set<string>();
  text.split('\n').forEach((line,i)=>{
    if(!line.trim())return;
    const [a,b='',c='',d='',...extra]=line.split('|').map(v=>v.trim());
    const fail=()=>{throw Error((i+1)+'. satırı kontrol et. Örnekteki sırayı ve | ayraçlarını kullan.')};
    if(extra.length||!c||line.length>350||line.includes('?'))fail();
    if(weekly){
      const day=weekdays.findIndex(w=>w.toLocaleLowerCase('tr')===a.toLocaleLowerCase('tr'));
      if(day<0||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b))fail();
      const key=day+b;
      if(seen.has(key))throw Error((i+1)+'. satırda aynı saate iki ders var.');
      seen.add(key);
      lessons.push({day,time:b,title:c,prep:d});
    }else{
      let from:string,to:string;
      try {from=iso(a);to=b?iso(b):from;}catch{throw Error((i+1)+'. satırdaki tarihi kontrol et.')}
      if(!types.includes(c)||!d||to<from)fail();
      const key=[from,to,c,d.toLocaleLowerCase('tr')].join('|');
      if(!seen.has(key))events.push({from,to,kind:c,title:d});
      seen.add(key);
    }
  });
  return {lessons:lessons.sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time)), events:events.sort((a,b)=>a.from.localeCompare(b.from))};
}
const fixed:Record<string,string>={
 '01-01':'Yılbaşı','04-23':'Ulusal Egemenlik ve Çocuk Bayramı','05-01':'Emek ve Dayanışma Günü',
 '05-19':'Atatürk’ü Anma, Gençlik ve Spor Bayramı','07-15':'Demokrasi ve Millî Birlik Günü',
 '08-30':'Zafer Bayramı','10-28':'Cumhuriyet Bayramı · 13.00 sonrası','10-29':'Cumhuriyet Bayramı'
};
// Diyanet 2026 and DHMİ AIP Türkiye GEN 2.1 (2027).
export function holiday(date:string){
 const h=fixed[date.slice(5)];
 if(h)return h;
 for(const first of ['2026-03-20','2026-05-27','2027-03-09','2027-05-16']){
   const ramadan=first.slice(5,7)==='03';
   const n=(Date.parse(date)-Date.parse(first))/86400000;
   const title=ramadan?'Ramazan Bayramı':'Kurban Bayramı';
   if(n===-1)return title+' arifesi · 13.00 sonrası';
   if(n>=0&&n<(ramadan?3:4))return title;
 }
 return '';
}
export function schoolDay(book:Book, students:Student[],date:string){
 const h=holiday(date), half=h.includes('13.00');
 const weekday=(new Date(date).getUTCDay()+6)%7;
 const items=students.flatMap(p=>{
   const s=book.schools[p.id];
   if(!s)return [];
   const events=s.events.filter(e=>e.from<=date&&e.to>=date);
   const closed=!!h&&!half||events.some(e=>e.kind==='Tatil'&&!(half&&/bayram|arife/i.test(e.title)));
   const lessons=closed||date<s.from||date>s.to?[]:s.lessons.filter(l=>l.day===weekday&&(!half||l.time<'13:00'));
   return [{p,lessons,events:events.filter(e=>!(h&&e.kind==='Tatil'&&/bayram|arife|yılbaşı/i.test(e.title)))}];
 });
 return {h,items};
}

// Keep uncertain OCR lines visible for review instead of dropping them.
export function localDraft(raw:string,weekly:boolean){
  let day='';
  const lines:string[]=[];
  for(const input of raw.split(/\r?\n/)){
    let line=input.trim();
    if(!line)continue;
    if(line.includes('|')){lines.push(line);continue;}
    if(weekly){
      const prefix=weekdays.find(d=>line.toLocaleLowerCase('tr').startsWith(d.toLocaleLowerCase('tr')));
      if(prefix){
        day=prefix;
        line=line.slice(prefix.length).replace(/^[ :–-]+/,'');
        if(!line)continue;
      }
      const time=line.match(/^(\d{1,2})[:.](\d\d)(?:\s*[-–]\s*\d{1,2}[:.]\d\d)?\s+(.+)$/);
      if(time&&day){
        lines.push([day,time[1].padStart(2,'0')+':'+time[2],time[3]].join(' | '));
        continue;
      }
    }else{
      const dates=line.match(/^(\d{1,2}[./]\d{1,2}[./]20\d\d)(?:\s*[-–]\s*(\d{1,2}[./]\d{1,2}[./]20\d\d))?\s+(.+)$/);
      if(dates){
        const title=dates[3].replace(/^[-–:]\s*/,'');
        const lower=title.toLocaleLowerCase('tr');
        const kind=/tatil|bayram/.test(lower)?'Tatil':/sınav|yazılı|deneme/.test(lower)?'Sınav':
          /toplantı|görüşme/.test(lower)?'Toplantı':/gezi/.test(lower)?'Gezi':/kayıt/.test(lower)?'Kayıt':
          /dönem|karne|öğretim/.test(lower)?'Dönem':'Etkinlik';
        const format=(s:string)=>s.split(/[./]/).map(v=>v.padStart(2,'0')).join('.');
        lines.push([format(dates[1]),dates[2]?format(dates[2]):'',kind,title].join(' | '));
        continue;
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export function mergeSchoolDocument(book:Book, child:string, today:string, weekly:string[], academic:string[], meals:SchoolMeal[]=[]):Book {
  const current=book.schools[child]??blank(today);
  const lessons=[...current.lessons], events=[...current.events];
  for(const lesson of parseLines(weekly.join('\n'),true).lessons){
    const existing=lessons.find(x=>x.day===lesson.day&&x.time===lesson.time);
    if(existing&&(existing.title!==lesson.title||existing.prep!==lesson.prep))throw Error('Bu gün ve saatte farklı bir ders kayıtlı. Takvimdeki dersi kontrol edin.');
    if(!existing)lessons.push(lesson);
  }
  for(const event of parseLines(academic.join('\n'),false).events){
    if(!events.some(x=>x.from===event.from&&x.to===event.to&&x.kind===event.kind&&x.title===event.title))events.push(event);
  }
  const mergedMeals = new Map<string,SchoolMeal>();
  for(const meal of [...(current.meals??[]),...meals]){
    const key = meal.date+'|'+meal.label.trim().toLocaleLowerCase('tr');
    mergedMeals.set(key,meal);
  }
  return {...book,schools:{...book.schools,[child]:{...current,lessons,events,meals:Array.from(mergedMeals.values())}}};
}
