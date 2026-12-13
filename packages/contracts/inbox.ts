const months='ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık'.split(' ');
export const categories=['Ödev','Etkinlik','Malzeme','İzin','Ödeme','Sınav','Diğer'];
export type Draft={title:string;date:string;category:string;warning?:string};
const samples=[
  'ödev çalışma sayfa kitap çöz test alıştırma proje okuyunuz okuma tamamla',
  'gezi toplantı tören gösteri seminer etkinlik piknik müze yarışma',
  'malzeme karton makas boya kalem getir suluk forma defter yapıştırıcı',
  'izin imza imzala imzalı muvafakat onay veli form dilekçe',
  'ücret ödeme öde yatır aidat tutar lira dekont taksit'
];
const lower=(s:string)=>s.replace(/İ/g,'i').replace(/I/g,'ı').toLowerCase();
const tokens=(s:string)=>new Set(lower(s).match(/[a-zçğıöşü]+/g)?.map(x=>x.slice(0,4)));
const vectors=samples.map(tokens);
// Nearest prototype by cosine similarity on binary word stems. Abstain on ties.
export function classify(text:string){
  const normalized=lower(text);
  if (/(?:^|[^a-zçğıöşü])(?:sınav[a-zçğıöşü]*|quiz(?:i|ler)?|lgs|yazılı(?:sı|ları|mız|ya|dan|nın)?|deneme(?:si)?)(?=$|[^a-zçğıöşü])/.test(normalized)
    && !/yazılı (?:izin|onay|açıklama|bildirim)|deneme (?:yaz|kitab|metni|dersi)/.test(normalized)) return 'Sınav';
  const words=tokens(text);
  const scores=vectors.map(v=>[...v].filter(w=>words.has(w)).length/Math.sqrt(v.size*Math.max(words.size,1)));
  const max=Math.max(...scores);
  return max && scores.filter(n=>n===max).length===1?categories[scores.indexOf(max)]:'Diğer';
}
export function asISO(value:string){
  const match=/^(\d{1,2})[./-](\d{1,2})[./-](20\d\d)$/.exec(value.trim());
  if(!match)return null;
  const [,d,m,y]=match.map(Number);
  const date=new Date(Date.UTC(y,m-1,d));
  return date.getUTCMonth()===m-1&&date.getUTCFullYear()===y&&date.getUTCDate()===d?date.toISOString().slice(0,10):null;
}
// Keep the original notice intact during review. Remove only a recognized
// standalone deadline once the parent changes it, never an exam reference
// inside an automatically generated study task.
export function reviseDeadline(draft:Draft,date:string):Draft{
 const old=asISO(draft.date);
 if(!old||old===asISO(date)||draft.warning)return {...draft,date};
 const parsed=suggest(draft.title);
 if(parsed.length!==1||asISO(parsed[0].date)!==old)return {...draft,date};
 const match=lower(draft.title).match(/\b\d{1,2}(?:[./-]\d{1,2}[./-]|\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s+)20\d\d\b/);
 if(!match||match.index===undefined)return {...draft,date};
 const title=(draft.title.slice(0,match.index)+draft.title.slice(match.index+match[0].length)).replace(/\s+/g,' ').trim();
 return {...draft,date,title};
}
export function suggest(raw:string):Draft[]{
  // Avoid treating an ordinal ("6. sınıf") as a sentence boundary.
  // Strip mobile chat headers before looking for deadlines.
  return raw.replace(/[\u200e\u200f]/g,'')
    .replace(/^\s*\[?\d{1,2}[./-]\d{1,2}[./-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:-\s*)?[^:\n]{1,70}:\s*/gm,'')
    .replace(/https?:\/\/\S+|\S+@\S+|(?:\+?\d[ ()-]*){10,}/gi,'[gizlendi]')
    .replace(/(\d)\.\s+(?=sınıf|Sınıf|ders|sayfa|dönem|kat|hafta|ünite|grup)/g,'$1· ')
    .split(/\n+|[!?;]+|\.\s+/)
    .map(x=>x.replace(/(\d)· /g,'$1. ').replace(/^[•*\s-]+/,'').trim())
    .filter(x=>x&&!/^(sayın velilerimiz|iyi günler|teşekkürler|merhaba)[,. ]*$/.test(lower(x)))
    .map(text=>{
      const normalized=lower(text);
      const matches=[...normalized.matchAll(/\b(\d{1,2})(?:[./-](\d{1,2})[./-]|\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s+)(20\d\d)\b/g)];
      const dates=matches.map(([,d,m,month,y])=>[d,m||String(months.indexOf(month)+1),y].join('.'));
      const remaining=matches.reduce((v,m)=>v.replace(m[0],''),normalized);
      let warning='';
      if(dates.length>1||/\d{1,2}\s*[-–]\s*\d{1,2}\s+[a-zçğıöşü]+/.test(normalized)) warning='Birden fazla tarih var. Bu iş için geçerli tarihi seç.';
      else if(/yarın|bugün|haftaya|gelecek hafta|önümüzdeki|\d{1,2}\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)/.test(remaining)) warning='Tarih mesajın gönderildiği güne veya yıla bağlı. Tarihi doğrula.';
      else if(dates.length&&!asISO(dates[0])) warning='Mesajdaki tarih geçersiz. Doğru tarihi gir.';
      else if(!dates.length&&/pazartesi|salı|çarşamba|perşembe|cuma|pazar|\d{1,2}[./]\d{1,2}/.test(remaining)) warning='Tam tarih belirtilmemiş. Tarihi doğrula.';
      return {title:text,category:classify(text),date:warning?'':dates[0]||'',warning};
    });
}

export function dailySummary(rows:{status:string;due_date:string|null;category:string;sanitized_text:string}[],today:string){
  const open=rows.filter(r=>r.status==='confirmed');
  const nextWeek=new Date(Date.parse(today+'T00:00:00Z')+7*86400000).toISOString().slice(0,10);
  const exams=open.filter(r=>r.category==='Sınav'&&r.due_date&&r.due_date>=today&&r.due_date<nextWeek)
    .sort((a,b)=>a.due_date!.localeCompare(b.due_date!));
  return {today:open.filter(r=>r.due_date===today).length,
    overdue:open.filter(r=>r.due_date&&r.due_date<today).length,
    undated:open.filter(r=>!r.due_date).length,
    exams:exams.length,nextExam:exams[0]?.sanitized_text};
}
