export const dayLabel=(iso:string)=>iso.split('-').reverse().join('.');
export function offset(day:string,n:number){
  return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}
export function monthGrid(month:string){
  const start=month+'-01';
  const lead=(new Date(start).getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>offset(start,i-lead));
}
export function preparation(title:string,date:string,today:string){
  const subject=title.replace(/\s+/g,' ').trim().slice(0,100);
  return ['Konuları gözden geçir · 15 dk','Örnek soruları çöz · 20 dk','Yanlışları tekrar et · 10 dk']
    .map((action,i)=>({date:offset(date,i-3),title:action+' — '+subject,category:'Ödev'}))
    .filter(item=>item.date>=today);
}
export function reminderAt(date:string,now:number){
  // Istanbul time. Prefer the prior evening, then the morning of the deadline.
  return [offset(date,-1)+'T19:00:00+03:00',date+'T08:00:00+03:00'].map(Date.parse).find(t=>t>now);
}
