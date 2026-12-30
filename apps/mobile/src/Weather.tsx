import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Image,Linking,Platform,Pressable,View} from 'react-native';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import {Btn,Field,Line,Sheet,State,T,useColors} from './Design';
import {Glyph} from './Glyph';

type Place={latitude:number;longitude:number;name:string;city?:string;province?:string};
type Forecast={temperature:number;code:number;high:number;low:number;rain:number;wind:number;date:string;updated:number};
const key='planimo.weather.place';
const autoRefreshMs=8*60*60*1000;
function validPlace(p:Place){return p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180&&typeof p.name==='string'}
const read=async()=>Platform.OS==='web'?null:SecureStore.getItemAsync(key);
const persist=async(p:Place|null)=>{if(Platform.OS!=='web'){if(p)await SecureStore.setItemAsync(key,JSON.stringify(p));else await SecureStore.deleteItemAsync(key)}};
async function json(url:string){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw Error();return await r.json()}finally{clearTimeout(timer)}
}
type Scene={place:Place;uri:string;credit:string};
async function provinceName(place:Place){
 const parts=place.name.split(',').map(x=>x.trim());
 let region=place.province||parts[1];
 if(!region&&place.latitude>39.75&&place.latitude<40.1&&place.longitude>32.45&&place.longitude<33.05)return 'Ankara';
 if(!region&&place.latitude>40.85&&place.latitude<41.3&&place.longitude>28.5&&place.longitude<29.4)return 'İstanbul';
 if(!region){
   try{
     const {granted}=await Location.getForegroundPermissionsAsync();
     if(granted){
       const [address]=await Location.reverseGeocodeAsync(place);
       region=address?.region||address?.city||'';
     }
   }catch{}
 }
 return (region||place.city||parts[0]).replace(/ (Province|İli)$/i,'').trim();
}
async function cityScene(place:Place,province:string):Promise<Scene|null>{
 const titles=[province].filter(t=>t&&t!=='Konum seç'&&t!=='Bulunduğun konum');
 if(!titles.length)return null;
 for(const language of ['tr','en']){
   const url='https://'+language+'.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=coordinates%7Cpageimages&piprop=thumbnail%7Cname&pithumbsize=960&pilicense=free&titles='+encodeURIComponent(titles.join('|'));
   const result=await json(url);
   let nearest=300;
   let best:Scene|null=null;
   for(const page of result.query?.pages||[]){
     const point=page.coordinates?.[0],uri=page.thumbnail?.source;
     if(!point||!page.pageimage||!uri?.startsWith('https://upload.wikimedia.org/wikipedia/commons/')||
       !/\.(jpe?g|webp)$/i.test(page.pageimage)||page.thumbnail.width<page.thumbnail.height)continue;
     const distance=111*Math.hypot(point.lat-place.latitude,(point.lon-place.longitude)*Math.cos(place.latitude*Math.PI/180));
     if(distance<nearest){
       nearest=distance;
       best={place,uri,credit:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(page.pageimage)};
     }
   }
   if(best)return best;
 }
 return null;
}
function condition(f:Forecast){
 if(f.code>=95)return {name:'Gök gürültülü',icon:'thunderstorm-outline',note:'Dışarı çıkmadan güncel hava uyarılarını kontrol et.',tone:'#283E60',rain:true};
 if(f.low<=0&&!(f.code>=71&&f.code<=77||f.code===85||f.code===86))return {name:'Don ihtimali',icon:'snow-outline',note:'Sabah don ve kaygan zemin ihtimali var. Kalın giysi ve uygun ayakkabı hazırla.',tone:'#315C7E',rain:false};
 if(f.code>=71&&f.code<=77||f.code===85||f.code===86)return {name:'Karlı',icon:'snow-outline',note:'Mont ve kaymayan ayakkabıları hazırla.',tone:'#315C7E',rain:true};
 if(f.high>=32)return {name:'Sıcak bir gün',icon:'sunny-outline',note:'Su matarası ve şapkayı unutma. Günün en sıcak saatlerine dikkat.',tone:'#8D4625',rain:false};
 if(f.code>=51&&f.code<=67||f.code>=80&&f.code<=82||f.rain>=50)return {name:'Yağışa hazırlanın',icon:'rainy-outline',note:'Şemsiye veya yağmurluk çantada olsun.',tone:'#35526C',rain:true};
 if(f.wind>=40)return {name:'Rüzgârlı',icon:'leaf-outline',note:'Dışarı çıkarken rüzgâra uygun bir kat giysi hazırla.',tone:'#315C60',rain:false};
 if(f.code===45||f.code===48)return {name:'Sisli',icon:'cloud-outline',note:'Sabah yola çıkarken görüş mesafesine dikkat.',tone:'#4B5B70',rain:false};
 return {name:f.code<=1?'Güneşli':'Bulutlu',icon:f.code<=1?'sunny-outline':'partly-sunny-outline',note:'Günün planına hazırsınız.',tone:'#284D68',rain:false};
}
function Rain({snow}:{snow:boolean}){
 const phase=useRef(new Animated.Value(0)).current;
 const [motion,setMotion]=useState(false);
 useEffect(()=>{
   let live=true;
   AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{if(live)setMotion(!reduce)}).catch(()=>{});
   const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',reduce=>setMotion(!reduce));
   return ()=>{live=false;sub.remove()};
 },[]);
 useEffect(()=>{
   if(!motion)return;
   const animation=Animated.loop(Animated.timing(phase,{toValue:1,duration:1400,useNativeDriver:true}));
   animation.start();return ()=>{animation.stop();phase.setValue(0)};
 },[motion,phase]);
 return <View pointerEvents="none" style={{position:'absolute',inset:0,overflow:'hidden'}}>
   {Array.from({length:14},(_,i)=><Animated.View key={i} style={{position:'absolute',left:`${i*7}%` as `${number}%`,top:((i*29)%100)-60,
     width:snow?5:2,height:snow?5:15,borderRadius:5,backgroundColor:'#DBF0FF',opacity:0.45,
     transform:[{translateY:phase.interpolate({inputRange:[0,1],outputRange:[0,130]})},{rotate:'16deg'}]}}/>)}
 </View>;
}
export function Weather(){
 const c=useColors();
 const [place,setPlace]=useState<Place|null>(null),[forecast,setForecast]=useState<Forecast|null>(null);
 const [sheet,open]=useState(false),[query,search]=useState(''),[results,setResults]=useState<Place[]>([]);
 const [busy,work]=useState(false),[error,fail]=useState('');
 const live=useRef(true),request=useRef(0);
 const lastAutoFetch=useRef(0);
 useEffect(()=>{live.current=true;read().then(raw=>{if(raw&&live.current){try{const p=JSON.parse(raw);if(validPlace(p))setPlace(p)}catch{}}}).catch(()=>{});
 return ()=>{live.current=false;request.current++}},[]);
 useEffect(()=>{
   if(!place)return;
   let valid=true;
   setForecast(null);
   const get=async(automatic=false)=>{
    const now=Date.now();
    if(automatic&&now-lastAutoFetch.current<autoRefreshMs)return;
    lastAutoFetch.current=now;
    try{
     const data=await json('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+'&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=1');
     const f={temperature:data.current?.temperature_2m,code:data.current?.weather_code,high:data.daily?.temperature_2m_max?.[0],low:data.daily?.temperature_2m_min?.[0],rain:data.daily?.precipitation_probability_max?.[0],wind:data.daily?.wind_speed_10m_max?.[0],date:data.daily?.time?.[0],updated:Date.now()};
     if(![f.temperature,f.code,f.high,f.low,f.rain,f.wind].every(Number.isFinite)||!f.date)throw Error();
     if(valid){setForecast(f);fail('')}
    }catch{if(valid)fail('Hava durumu alınamadı. Bir süre sonra yeniden denenecek.')}
   };
   void get();
   const timer=setInterval(()=>void get(true),autoRefreshMs);
   const sub=AppState.addEventListener('change',s=>{if(s==='active')void get(true)});
   return ()=>{valid=false;clearInterval(timer);sub.remove()};
 },[place]);
 async function choose(p:Place|null){
   request.current++;await persist(p);setPlace(p);setForecast(null);fail('');setResults([]);open(false);
 }
 async function locate(){
   if(busy)return;
   work(true);fail('');
   try{
     const permission=await Location.requestForegroundPermissionsAsync();
     if(!permission.granted){fail('Konum izni verilmedi. Şehir seçerek devam edebilirsin.');return}
     const position=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
     if(!live.current)return;
     const latitude=Math.round(position.coords.latitude*100)/100,longitude=Math.round(position.coords.longitude*100)/100;
     let name='Konum seç',province:string|undefined;
     try{
       const [address]=await Location.reverseGeocodeAsync({latitude,longitude});
       province=address?.region||undefined;
       name=[address?.city||address?.subregion||address?.district,address?.region].filter((v,i,a)=>v&&a.indexOf(v)===i).join(', ')||name;
     }catch{}
     if(!live.current)return;
     await choose({latitude,longitude,name,province});
   }catch{if(live.current)fail('Konum alınamadı. Şehir seçebilirsin.')}
   finally{if(live.current)work(false)}
 }
 async function find(){
   if(busy||query.trim().length<2)return;
   const id=++request.current;work(true);fail('');setResults([]);
   try{
     const data=await json('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(query.trim())+'&count=5&language=tr');
     if(!live.current||id!==request.current)return;
     const places=(data.results||[]).map((r:{latitude:number;longitude:number;name:string;admin1?:string;country?:string})=>({latitude:r.latitude,longitude:r.longitude,city:r.name,province:r.admin1||r.name,name:[r.name,r.admin1,r.country].filter(Boolean).join(', ')})).filter(validPlace);
     setResults(places);if(!places.length)fail('Şehir bulunamadı.');
   }catch{if(live.current&&id===request.current)fail('Şehir aranamadı. Tekrar dene.')}
   finally{if(live.current)work(false)}
 }
 const [local,setLocal]=useState<{place:Place;asset:number}|null>(null);
 const [scene,setScene]=useState<Scene|null>(null);
 useEffect(()=>{
   let active=true;
   setScene(null);
   setLocal(null);
   if(place)void provinceName(place).then(async province=>{
     if(!active)return;
     const name=province.toLowerCase().normalize('NFD').replace(/\u0307/g,'');
     if(name==='ankara'||name==='istanbul'){
       setLocal({place,asset:name==='ankara'?require('../assets/ankara.png'):require('../assets/istanbul.png')});
       return;
     }
     const value=await cityScene(place,province);
     if(active)setScene(value);
   }).catch(()=>{});
   return ()=>{active=false};
 },[place]);
 const asset=local&&local.place===place?local.asset:null;
 const photo=scene&&scene.place===place?scene:null;
 const style=forecast?condition(forecast):null;
 const code=forecast?.code??-1;
 const snow=(code>=71&&code<=77)||code===85||code===86;
 const banner=asset===require('../assets/ankara.png')&&(snow||forecast&&forecast.low<=0)?require('../assets/ankara-winter.png'):asset;
 const wet=(code>=51&&code<=67)||(code>=80&&code<=82)||code>=95;
 const fog=code===45||code===48;
 const sky=code>=95?'#243451':snow?'#BFD9F3':wet?'#365675':fog?'#B5BBC6':code>=2?'#71889F':'#FFBC60';
 return <>
   <View style={{borderRadius:20,overflow:'hidden',minHeight:118,backgroundColor:style?.tone||'#284D68'}}>
     <Image key={photo?.uri||String(banner)} source={banner??(photo?{uri:photo.uri}:require('../assets/school.jpg'))}
       onError={()=>{if(photo)setScene(current=>current===photo?null:current)}}
       style={{position:'absolute',width:'100%',height:'100%',opacity:0.94}}/>
     <View pointerEvents="none" style={{position:'absolute',inset:0,backgroundColor:sky,opacity:snow||fog?0.52:wet?0.45:code>=2?0.26:0.08}}/>
     {(wet||snow)&&<Rain snow={snow}/>}
     <View pointerEvents="none" style={{position:'absolute',inset:0,flexDirection:'row'}}>
       {Array.from({length:40},(_,i)=><View key={i} style={{flex:1,backgroundColor:'#092240',opacity:0.76*Math.min(1,(40-i)/22)}}/>)}
     </View>
     <View style={{paddingHorizontal:18,paddingVertical:12,gap:4,width:'72%',flexGrow:1,justifyContent:'center'}}>
       <Line>
         <Pressable accessibilityRole="button" accessibilityLabel="Hava durumu konumunu değiştir" onPress={()=>open(true)} style={{flex:1,minHeight:30,justifyContent:'center'}}>
           <Line wrap>
             <T color="#FFFFFF" kind="section">{place?.name==='Bulunduğun konum'?'Konum seç':place?.name.split(',')[0]||'Bugünün havası'}</T>
             {forecast&&<T kind="title" color="#FFFFFF">{Math.round(forecast.temperature)}°</T>}
           </Line>
         </Pressable>
       </Line>
       {forecast&&style?<><Line>
         <Glyph name={style.icon} size={24} color="#FFFFFF"/>
         <View style={{flex:1}}>
           <T color="#FFFFFF" bold>{style.name}</T>
           <T color="#FFFFFF" kind="tiny">{Math.round(forecast.low)}° / {Math.round(forecast.high)}° · Yağış %{Math.round(forecast.rain)}</T>
         </View>
       </Line>
       </>:<><T color="#FFFFFF" bold>{place?(error?'Hava durumu alınamadı':'Hava durumu yükleniyor…'):'Okula çıkmadan hava durumuna göz at.'}</T>
       {!place&&<Pressable accessibilityRole="button" onPress={()=>open(true)} style={{minHeight:32,justifyContent:'center'}}><T color="#FFD166" bold>Konum veya şehir seç →</T></Pressable>}</>}
     </View>
   </View>
   {style&&<Line>
     <Glyph name={wet?'umbrella-outline':style.icon==='snow-outline'?'shirt-outline':'bulb-outline'} size={21} color={c.night?c.sunshine:'#CD680B'}/>
     <T kind="small">{style.note}</T>
   </Line>}
   {sheet&&<Sheet title="Hava durumu" close={()=>open(false)}>
     <T kind="small">Yaklaşık konumun hava tahmini almak için hava servisiyle paylaşılır. Şehir görseli için gerektiğinde il adı Wikipedia’ya gönderilir. Görsel Wikimedia Commons’tan alınır.</T>
     <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL('https://open-meteo.com/').catch(()=>{})}><T kind="tiny" color={c.muted}>Hava verisi: Open-Meteo</T></Pressable>
     {photo&&<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(photo.credit).catch(()=>{})}><T kind="small" color={c.active}>Şehir fotoğrafı · Eser sahibi ve lisans ↗</T></Pressable>}
     <Btn label="Konumumu kullan" icon="location-outline" disabled={busy} on={()=>void locate()}/>
     <Field label="Veya şehir ara" value={query} onChangeText={search} placeholder="İstanbul" autoCapitalize="words"/>
     <Btn label="Ara" disabled={busy||query.trim().length<2} on={()=>void find()}/>
     {busy&&<State busy text="Yükleniyor…"/>}
     {!!error&&<State error text={error}/>}
     {results.map(p=><Btn key={p.latitude+','+p.longitude} label={p.name} on={()=>void choose(p).catch(()=>fail('Konum kaydedilemedi.'))}/>)}
     {place&&<Btn label="Konumu kaldır" on={()=>void choose(null).catch(()=>fail('Konum kaldırılamadı.'))}/>}
     <T kind="tiny">Tahmine dayalı hazırlık önerileri sunulur. Buzlanma kesin olarak tespit edilmez.</T>
   </Sheet>}
 </>;
}
