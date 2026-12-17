import React,{useState} from 'react';
import {Linking, Pressable, View} from 'react-native';
import {Glyph} from './Glyph';
import {useRadar} from './liveRadar';
import {dayLabel} from '../../../packages/contracts/calendar';
import {Box,Btn,Line,State,T,Field,useColors} from './Design';

export function RadarPreview({today, grade}: {today: string; grade?: number}) {
  const c=useColors();
  const [error, fail] = useState(false);
  const feed=useRadar(grade);
  const picks=feed.items.slice(0,3);
  if(feed.busy)return <State busy text="Güncel fırsatlar yükleniyor…"/>;
  if(feed.error)return <Btn label="Fırsatları yenile" icon="refresh" on={feed.refresh}/>;
  if (!picks.length) return <State text="Bu sınıf için şu an güncel fırsat yok." />;
  return (
    <View style={{gap:10}}>
      {picks.map(item => {
        const science = item.topic === 'Bilim';
        const contest = item.topic === 'Yarışma';
        const source = item.url.split('/')[2].replace(/^www\./, '');
        return (
          <Pressable key={item.url} accessibilityRole="link"
            accessibilityHint="Kurumun web sitesini açar"
            onPress={() => {
              fail(false);
              Linking.openURL(item.url).catch(() => fail(true));
            }}
            style={({pressed}) => ({
              flexDirection: 'row', alignItems: 'center', gap: 12,
              borderRadius:20,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,padding:14, opacity: pressed ? 0.65 : 1,
            })}>
            <View style={{
              width: 52, height: 64, borderRadius: 16, alignItems: 'center',
              justifyContent: 'center', backgroundColor: science ? c.sage : contest ? c.sand : c.sunshine,
            }}>
              <Glyph name={science ? 'flask-outline' : contest ? 'trophy-outline' : 'hardware-chip-outline'} color={!science&&!contest?c.onAccent:c.ink} size={28} />
            </View>
            <View style={{flex: 1, gap: 3}}>
              <T kind="tiny" bold color={c.gold}>{item.topic} · {source}</T>
              <T bold>{item.title}</T>
              <T kind="small" color={c.muted}>{item.note}</T>
              <T kind="tiny" color={c.muted}>{item.until ? 'Son başvuru · ' + dayLabel(item.until) : 'Resmî kaynağı incele →'}</T>
            </View>
            <Glyph name="open-outline" size={18} color={c.muted} />
          </Pressable>
        );
      })}
      {error && <State error text="Bağlantı açılamadı. Lütfen tekrar dene." />}
    </View>
  );
}
export function Radar({today,grade,add}:{today:string;grade?:number;add:(title:string,date:string|null)=>void}){
 const [topic,pick]=useState(''),[error,fail]=useState(false);
 const [city,setCity]=useState(''),[age,setAge]=useState('');
 const feed=useRadar(grade,topic,city,age),results=feed.items;
 return <>
   <Field label="Şehir" value={city} onChangeText={setCity} placeholder="Tümü"/>
   <Field label="Yaş" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={2}/>
   <T kind="tiny">Şehri ve yaş grubu belirtilmeyen fırsatlar da listelenir. Kaynakta belirtilen yaş ve sınıf bilgileri kullanılır.</T>
   {feed.busy&&<State busy text="Güncel kaynaklar yükleniyor…"/>}
   {feed.error&&<State error text="Kaynak akışı alınamadı."/>}
   <Btn compact icon="refresh" label="Yenile" on={feed.refresh}/>
   <T>{grade?grade+'. sınıf · ':''}Başvuru ve kontenjan bilgilerini kurumun sitesinden doğrula.</T>
   <Line wrap>{['','Bilim','Yarışma','Teknoloji'].map(t=><Btn key={t} compact selected={t===topic} label={t||'Tümü'} on={()=>pick(t)}/>)}</Line>
   {error&&<State error text="Kaynak açılamadı."/>}
   {!results.length&&<State text="Bu seçim için güncel fırsat yok."/>}
   {results.map(o=><Box key={o.url}>
     <T kind="small" bold>{o.until?'Son başvuru · '+dayLabel(o.until):'Kurum rehberi · '+o.topic}</T>
     <T kind="section">{o.title}</T>{o.published&&<T kind="tiny">Haber tarihi · {dayLabel(o.published)}</T>}<T>{o.note}</T>
     <Btn label="Resmî kaynağı aç" icon="open-outline" on={()=>{fail(false);Linking.openURL(o.url).catch(()=>fail(true))}}/>
     <Btn primary label="Hatırlatma hazırla" on={()=>add(o.title+' · Başvuruyu kontrol et',o.until)}/>
   </Box>)}
 </>;
}
