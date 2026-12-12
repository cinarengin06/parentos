const months='ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık'.split(' ');
export const categories=['Ödev','Etkinlik','Malzeme','İzin','Ödeme','Diğer'];
export type Draft={title:string;date:string;category:string};
const samples=[
  'ödev çalışma sayfa kitap çöz test alıştırma proje okuyunuz okuma tamamla',
  'gezi toplantı tören gösteri seminer etkinlik sınav piknik müze yarışma',
  'malzeme karton makas boya kalem getir suluk forma defter yapıştırıcı',
  'izin imza imzala imzalı muvafakat onay veli form dilekçe',
  'ücret ödeme öde yatır aidat tutar lira dekont taksit'
];
const lower=(s:string)=>s.replace(/İ/g,'i').replace(/I/g,'ı').toLowerCase();
const tokens=(s:string)=>new Set(lower(s).match(/[a-zçğıöşü]+/g)?.map(x=>x.slice(0,4)));
const vectors=samples.map(tokens);
// Nearest prototype by cosine similarity on binary word stems. Abstain on ties.
export function classify(text:string){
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
export function suggest(raw:string):Draft[]{
  return raw.split(/\n+|[!?;]+|\.\s+(?!\d)/).map(x=>x.replace(/^[•*\s-]+/,'').trim())
    .filter(x=>x&&!/^(sayın velilerimiz|iyi günler|teşekkürler|merhaba)[,. ]*$/i.test(x))
    .map(text=>{
      const matches=[...lower(text).matchAll(/\b(\d{1,2})(?:[./-](\d{1,2})[./-]|\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\s+)(20\d\d)\b/g)];
      const dates=matches.map(([,d,m,month,y])=>[d,m||String(months.indexOf(month)+1),y].join('.'));
      const title=text.replace(/https?:\/\/\S+|\S+@\S+|(?:\+?\d[ ()-]*){10,}/gi,'[gizlendi]');
      return {title,category:classify(text),date:dates.length===1&&asISO(dates[0])?dates[0]:''};
    });
}
