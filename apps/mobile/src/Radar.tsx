import React,{useState} from 'react';
import {Image,Linking,Pressable,Text,View} from 'react-native';
import {Glyph} from './Glyph';
import {useRadar,type Opportunity} from './liveRadar';
import {Btn,Line,State,Field,useColors} from './Design';

function OpportunityLink({item,onError}:{item:Opportunity;onError:()=>void}){
 const c=useColors();
 const art=item.topic==='Bilim'?0:item.topic==='Yarışma'?1:2;
 return <Pressable accessibilityRole="link" accessibilityLabel={item.title}
   accessibilityHint="Kaynağın web sitesini açar"
   onPress={()=>void Linking.openURL(item.url).catch(onError)}
   style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,
     minHeight:68,paddingVertical:8,opacity:pressed?0.6:1})}>
   <View style={{width:52,height:52,borderRadius:12,overflow:'hidden',backgroundColor:'#FFF4E6'}}>
     <Image accessible={false} source={require('../assets/intro.png')} style={{
       position:'absolute',width:104,height:104,left:art%2?-52:0,top:art>=2?-52:0,
     }}/>
   </View>
   <Text numberOfLines={2} style={{flex:1,fontFamily:'InterBold',fontSize:14,lineHeight:20,color:c.ink}}>{item.title}</Text>
   <Glyph name="open-outline" color={c.muted} size={16}/>
 </Pressable>;
}
export function RadarPreview({today,grade}:{today:string;grade?:number}){
 const [error,fail]=useState(false),feed=useRadar(grade);
 if(feed.busy)return <State busy text="Fırsatlar yükleniyor…"/>;
 if(feed.error)return <Btn label="Yenile" icon="refresh" on={feed.refresh}/>;
 if(!feed.items.length)return <State text="Güncel fırsat yok."/>;
 return <View>
   {feed.items.slice(0,3).map(item=><OpportunityLink key={item.url} item={item} onError={()=>fail(true)}/>)}
   {error&&<State error text="Bağlantı açılamadı."/>}
 </View>;
}
export function Radar({today,grade,add}:{today:string;grade?:number;add:(title:string,date:string|null)=>void}){
 const [topic,pick]=useState(''),[error,fail]=useState(false),[filters,toggle]=useState(false);
 const [city,setCity]=useState(''),[age,setAge]=useState('');
 const feed=useRadar(grade,topic,city,age);
 return <>
   <Line>
     <Btn compact icon="options-outline" label="Filtre" selected={filters} on={()=>toggle(!filters)}/>
     <View style={{flex:1}}/>
     <Btn compact icon="refresh" label="Yenile" on={feed.refresh}/>
   </Line>
   {filters&&<>
     <Field label="Şehir" value={city} onChangeText={setCity} placeholder="Tümü"/>
     <Field label="Yaş" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={2}/>
     <Line wrap>{['','Burs','Bilim','Yarışma','Teknoloji'].map(t=><Btn key={t} compact selected={t===topic} label={t||'Tümü'} on={()=>pick(t)}/>)}</Line>
   </>}
   {feed.busy&&<State busy text="Fırsatlar yükleniyor…"/>}
   {feed.error&&<State error text="Kaynak akışı alınamadı."/>}
   {error&&<State error text="Bağlantı açılamadı."/>}
   {!feed.busy&&!feed.error&&!feed.items.length&&<State text="Bu seçim için güncel fırsat yok."/>}
   <View>{feed.items.map(item=><OpportunityLink key={item.url} item={item} onError={()=>fail(true)}/>)}</View>
 </>;
}
