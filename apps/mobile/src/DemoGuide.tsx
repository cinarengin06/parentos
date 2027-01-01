import {Wordmark} from './Wordmark';
import React,{useState} from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import {Btn,Line,T,useColors} from './Design';
import {Glyph} from './Glyph';
import {schoolDay,emptyBook, type Book} from './school';
import {offset,dayLabel} from '../../../packages/contracts/calendar';
import type {Row} from '../../../packages/contracts/semantic';

const deniz={id:'a',display_name:'Deniz',grade_level:6};
export function sampleBook(today:string):Book{
 const subjects=[
  ['Türkçe','Matematik','Fen bilimleri','Müzik','İngilizce'],
  ['Beden eğitimi','Görsel sanatlar','Türkçe','Matematik','Fen bilimleri'],
  ['İngilizce','Türkçe','Robotik','Sosyal bilgiler','Matematik'],
  ['Fen bilimleri','Matematik','Türkçe','Beden eğitimi','İngilizce'],
  ['Sosyal bilgiler','Matematik','İngilizce','Türkçe','Kulüp saati'],
 ];
 return {...emptyBook(),schools:{a:{school:'Beştepe',teacher:'',section:'6/A',from:offset(today,-90),to:offset(today,180),
  lessons:subjects.flatMap((names,day)=>names.map((title,i)=>({day,title,time:['08:25','09:20','10:15','11:10','12:05'][i],prep:title==='Beden eğitimi'?'Spor çantası':''}))),
  events:[{from:offset(today,6),to:offset(today,6),kind:'Toplantı',title:'6/A veli toplantısı'},
    {from:offset(today,12),to:offset(today,16),kind:'Tatil',title:'Ara tatil'},
    {from:offset(today,24),to:offset(today,24),kind:'Etkinlik',title:'Bahar konseri'}]}}};
}
export function samplePlans(today:string):Row[]{
 const rows:Row[]=[];
 function add(id:string,days:number,category:string,title:string,time:string,description:string,child='a'){
  rows.push({id,child_id:child,category,sanitized_text:title,due_date:offset(today,days),status:days<0?'completed':'confirmed',
    details:{time,description,sourceKey:'example-'+id}});
 }
 add('form',0,'İzin ve onay','Gezi izin formunu imzala','17:00','Ekin’in imzalı formunu sınıf öğretmenine teslim et.','b');
 add('fee',1,'Ödeme','Gezi ücretini yatır','16:00','Dekontu okul portalına yükle.','b');
 rows[1].details!.amount='750 TL';
 add('bag',2,'Malzeme','Matara ve yedek tişört hazırla','20:00','Gezi çantasına ekle.','b');
 add('trip',3,'Etkinlik','Bilim merkezine gezi','09:00','Okul bahçesinden hareket. Dönüş 15.30.','b');
 for(let week=0;week<6;week++){
  add('tennis'+week,week*7,'Etkinlik','Tenis kursu','18:30','Her hafta aynı gün · 60 dakika. Raket ve su matarasını al.');
  Object.assign(rows[rows.length-1].details!,{recurrence:'weekly',recurrenceUntil:offset(today,35)});
 }
 add('trial',2,'Sınav','Türkiye geneli deneme sınavı','09:30','09.00’da okulda ol. İki kurşun kalem, silgi ve su getir.');
 add('math',4,'Sınav','Matematik yazılısı','10:15','Konular: kesirlerde işlemler, ondalık gösterimler ve oran. Defterdeki 3 örneği tekrar et.');
 add('study',1,'Ödev','Kesirlerden 10 soru çöz','19:00','Yanlışlarını işaretle. Yazılıdan önce tekrar bak.');
 add('robot',5,'Proje','Robotik takım sunumu','14:00','Robotu şarj et, sunum dosyasını yedekle.');
 ['Kitap özeti','Yüzme antrenmanı','Fen kısa sınavı','Problem seti','Okuma günlüğü','Satranç turnuvası'].forEach((title,i)=>
   add('done'+i,[-1,-3,-5,-8,-12,-40][i],['Ödev','Etkinlik','Sınav','Ödev','Ödev','Etkinlik'][i],title,'16:00','Örnek çalışma'));
 return rows;
}
export function DemoGuide({today,book,rows,visit}:{today:string;book:Book;rows:Row[];visit:(tab:number,date:string,child:string|null,item?:Row)=>void}){
 const c=useColors();
 const [chosen,pick]=useState(0);
 const scroll=React.useRef<ScrollView>(null);
 const lessons=Array.from({length:21},(_,i)=>offset(today,i)).find(date=>schoolDay(book,[deniz],date).items.some(x=>x.lessons.length));
 const examples=[
  ['school-outline','Bir duyuru, dört hazırlık','“Bilim merkezi gezisi için izin formu ve 750 TL gerekiyor. Matara ve yedek tişört getirin.”','form fee bag trip'],
  ['tennisball-outline','Her hafta tenis','Deniz’in altı haftalık kursu. Bir antrenmanı tamamla, sonraki haftalara bak.','tennis0 tennis1 tennis2 tennis3 tennis4 tennis5'],
  ['book-outline','Beştepe ders programı','Deniz · 6/A. Gün değiştirerek hangi derse ne zaman gireceğini gör.',''],
  ['document-text-outline','Türkiye geneli deneme','Sınav saatine dokun. Okula kaçta gidileceğini ve çantaya neler koyacağını gör.','trial'],
  ['calculator-outline','Konularıyla matematik yazılısı','Kesirler, ondalık gösterimler ve oran. Yazılıya dokunarak çalışma planı önerisini dene.','math study'],
  ['calendar-outline','Akademik takvim','Veli toplantısı, ara tatil ve konser aynı takvimde. Tarihe dokunarak o güne git.',''],
  ['stats-chart-outline','Deniz’in gelişimi','Bir ayda kaç ödev bitti? Rapor dönemini değiştir, gözlemleri incele.',''],
  ['hardware-chip-outline','Robotik takım sunumu','Son hazırlıkları kontrol et ve sunumu tamamlandı olarak işaretle.','robot'],
 ];
 const [icon,title,copy,ids]=examples[chosen];
 return <ScrollView ref={scroll} contentContainerStyle={{gap:14,padding:18,maxWidth:620,width:'100%',alignSelf:'center'}}>
  <T kind="title">Örnek kullanım senaryoları</T>
  <T kind="small" color={c.muted}>Deniz ve Ekin’in ailesiyle <Wordmark/>’yu keşfet. Okul bilgileri ve kayıtlar örnektir. Değişikliklerin denemede kalır.</T>
  <View style={{gap:10,padding:16,borderRadius:20,backgroundColor:c.sage}}>
   <Line><Glyph name={icon} color={c.active}/><T kind="section">{title}</T></Line>
   <T kind="small">{copy}</T>
   {rows.filter(r=>ids.split(' ').includes(r.id)).map(r=><Btn key={r.id} icon={r.status==='completed'?'checkmark-circle':'chevron-forward-circle-outline'}
     label={dayLabel(r.due_date!)+' · '+r.details?.time+' · '+r.sanitized_text}
     on={()=>visit(1,r.due_date!,r.child_id||null,r)}/>)}
   {chosen===2&&lessons&&schoolDay(book,[deniz],lessons).items[0]?.lessons.map(l=><T key={l.time} kind="small">{l.time}  ·  {l.title}</T>)}
   {chosen===5&&book.schools.a?.events.map(e=><Btn key={e.title} label={dayLabel(e.from)+' · '+e.title} on={()=>visit(1,e.from,'a')}/>)}
   <Btn primary label={chosen===6?'Raporu incele':chosen===0?'Aile planını aç':'Takvimde incele'} on={()=>visit(chosen===6?3:chosen===0?0:1,chosen===2?lessons||today:rows.find(r=>r.id===ids.split(' ')[0])?.due_date||today,chosen===0?null:'a')}/>
  </View>
  {examples.map(([symbol,label],i)=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected:i===chosen}}
    onPress={()=>{pick(i);scroll.current?.scrollTo({y:0,animated:true})}} style={{flexDirection:'row',gap:12,alignItems:'center',minHeight:48}}>
    <View style={{padding:10,borderRadius:14,backgroundColor:[c.sand,c.sage,c.lemon][i%3]}}><Glyph name={symbol} color={c.ink}/></View>
    <View style={{flex:1}}><T bold>{label}</T></View><Glyph name={chosen===i?'checkmark-circle':'chevron-forward'} color={c.active}/>
  </Pressable>)}
 </ScrollView>;
}
