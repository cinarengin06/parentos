import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';
import type {Row} from '../../../packages/contracts/semantic';
import {offset,dayLabel} from '../../../packages/contracts/calendar';
import {schoolDay,type Book,type Student} from './school';
const bridge=Platform.OS==='web'?null:requireOptionalNativeModule<{widgetSnapshot?:(data:string)=>Promise<void>}>('NoticeReader');
export async function updateWidget(rows:Row[],today:string,book:Book,students:Student[],demo:boolean){
 if(demo)return;
 const tomorrow=offset(today,1);
 const due=rows.filter(r=>r.status==='confirmed'&&r.due_date===today);
 const prep=rows.filter(r=>r.status==='confirmed'&&r.due_date===tomorrow&&['Ödev','Sınav','Ödeme','Malzeme','İzin ve onay','Proje'].includes(r.category));
 const lessons=schoolDay(book,students,tomorrow).items.flatMap(x=>x.lessons.filter(l=>l.prep).map(l=>l.prep));
 const text=['Bugün · '+due.length+' iş',...due.slice(0,2).map(r=>'○ '+r.sanitized_text),
   ...(prep.length||lessons.length?['Yarın için hazırlık',...prep.slice(0,2).map(r=>'○ '+r.sanitized_text),...lessons.slice(0,1)]:[])].join('\n').slice(0,700);
 await bridge?.widgetSnapshot?.(JSON.stringify({date:today,label:dayLabel(today),text}));
}
export async function clearWidget(){await bridge?.widgetSnapshot?.('{}')}
