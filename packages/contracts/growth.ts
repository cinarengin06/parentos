export const areas = {
  academic:{label:'Akademik',color:'#E4F0E5',examples:['Okuduğu bir bölümü kendi sözleriyle anlattı.','Bir soruyu iki farklı yolla çözdü.'],idea:'Bugün öğrendiğin bir şeyi bana nasıl anlatırdın?'},
  social:{label:'Sosyal',color:'#FBE7CC',examples:['Grup çalışmasında bir görev üstlendi.','Bir arkadaşını oyuna davet etti.'],idea:'Bugün biriyle birlikte yapmaktan keyif aldığın şey neydi?'},
  physical:{label:'Fiziksel',color:'#E1EDF8',examples:['Birlikte yürüyüşe çıktık.','Açık havada oyun oynadı.'],idea:'Birlikte hangi hareketli oyunu oynayalım?'},
  personal:{label:'Kişisel',color:'#EFE7F6',examples:['Okul çantasını kendi hazırladı.','Yeni bir uğraş denedi.'],idea:'Bugün kendi başına yaptığın hangi şey seni sevindirdi?'}
};
export type Area=keyof typeof areas;
export const domains=Object.keys(areas) as Area[];
export type Observation={id:string;child_id:string;observed_on:string;domain:Area;note:string};
export type ChildProfile={id:string;display_name:string;grade_level:number};
export type NewObservation=Omit<Observation,'id'>;
export const cleanNote=(text:string)=>text.trim().replace(/\s+/g,' ');
export function history(rows:Observation[],child:string,area:Area|null,from:string){
 return rows.filter(r=>r.child_id===child&&(!area||r.domain===area)&&r.observed_on>=from)
  .sort((a,b)=>b.observed_on.localeCompare(a.observed_on));
}
export const sameEntry=(a:NewObservation,b:NewObservation)=>a.child_id===b.child_id&&a.observed_on===b.observed_on&&a.domain===b.domain&&cleanNote(a.note)===cleanNote(b.note);
