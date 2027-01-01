export const areas = {
  academic:{label:'Akademik',color:'#E4F0E5',examples:['Okuduğu bir bölümü kendi sözleriyle anlattı.','Bir soruyu iki farklı yolla çözdü.'],idea:'Bugün öğrendiğin bir şeyi bana nasıl anlatırdın?'},
  social:{label:'Sosyal',color:'#FBE7CC',examples:['Grup çalışmasında bir görev üstlendi.','Bir arkadaşını oyuna davet etti.'],idea:'Bugün biriyle birlikte yapmaktan keyif aldığın şey neydi?'},
  physical:{label:'Fiziksel',color:'#E1EDF8',examples:['Birlikte yürüyüşe çıktık.','Açık havada oyun oynadı.'],idea:'Birlikte hangi hareketli oyunu oynayalım?'},
  personal:{label:'Kişisel',color:'#EFE7F6',examples:['Okul çantasını kendi hazırladı.','Yeni bir uğraş denedi.'],idea:'Bugün kendi başına yaptığın hangi şey seni sevindirdi?'}
};
export type Area=keyof typeof areas;
export const domains=Object.keys(areas) as Area[];
export type Observation={id:string;child_id:string;observed_on:string;domain:Area;note:string;canRemove?:boolean};
export type ChildProfile={id:string;display_name:string;grade_level:number};
export type NewObservation=Omit<Observation,'id'|'canRemove'>;
export const cleanNote=(text:string)=>text.trim().replace(/\s+/g,' ');
export function history(rows:Observation[],child:string,area:Area|null,from:string){
 return rows.filter(r=>r.child_id===child&&(!area||r.domain===area)&&r.observed_on>=from)
  .sort((a,b)=>b.observed_on.localeCompare(a.observed_on));
}
export const sameEntry=(a:NewObservation,b:NewObservation)=>a.child_id===b.child_id&&a.observed_on===b.observed_on&&a.domain===b.domain&&cleanNote(a.note)===cleanNote(b.note);

export const meetingQuestions:Record<Area,string>={
 academic:'Sınıfta yeni bir konuyu öğrenirken hangi yöntemler işine yarıyor?',
 social:'Grup çalışmalarında nasıl bir rol üstleniyor?',
 physical:'Hareketli etkinliklerden en çok hangilerine katılmayı seviyor?',
 personal:'Okulda hangi sorumlulukları kendi başına üstleniyor?'
};

// Each source returns its newest matching observation first, including same-day ties.
export async function meetingExamples(child:string,from:string,to:string,
 latest:(area:Area)=>Promise<Observation[]>){
 const groups=await Promise.all(domains.map(async area=>{
   const rows=await latest(area);
   return history(rows,child,area,from).filter(row=>row.observed_on<=to).slice(0,1);
 }));
 return groups.flat();
}

type ReportPlan={category:string;status:string;child_id?:string|null;due_date:string|null;end_date?:string|null;sanitized_text:string};
export type SchoolExam={child_id:string;from:string;to:string;title:string};

// Report attendance for completed tasks and exams whose calendar date has passed.
// This is a derived display value: the calendar row itself remains unchanged.
export function growthReport(plans:ReportPlan[],schoolExams:SchoolExam[],child:string,onlyChild:boolean,from:string,today:string){
 const counts={'Ödev':0,'Etkinlik':0,'Sınav':0};
 const matches=(id?:string|null)=>id===child||(onlyChild&&!id);
 const inPeriod=(date:string|null)=>!!date&&date>=from&&date<=today;
 const examKey=(title:string,date:string)=>date+'|'+cleanNote(title).toLocaleLowerCase('tr-TR');
 const exams=new Set<string>();
 for(const row of plans){
   if(!matches(row.child_id)||!inPeriod(row.due_date))continue;
   if(row.category==='Sınav'){
     if(row.status==='completed'||(row.status==='confirmed'&&(row.end_date||row.due_date!)<today))
       exams.add(examKey(row.sanitized_text,row.due_date!));
   }else if(row.status==='completed'&&(row.category==='Ödev'||row.category==='Etkinlik'))counts[row.category]++;
 }
 for(const exam of schoolExams){
   if(exam.child_id===child&&inPeriod(exam.from)&&(exam.to||exam.from)<today)
     exams.add(examKey(exam.title,exam.from));
 }
 counts['Sınav']=exams.size;
 return counts;
}
