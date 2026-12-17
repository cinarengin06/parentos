import React from 'react';
import {View,Text} from 'react-native';
import {Glyph} from './Glyph';
const navy='#0F2B4C',cream='#FFF4E6';
function Paper({label,icon,color='#FF6F61',rotate='0deg'}:{label:string;icon:string;color?:string;rotate?:string}){
 return <View style={{width:'43%',minHeight:86,padding:12,borderRadius:16,backgroundColor:'#FFFFFF',gap:8,transform:[{rotate}],shadowColor:navy,shadowOpacity:0.07,shadowRadius:5,shadowOffset:{width:0,height:2}}}>
   <Glyph name={icon} size={26} color={color}/><Text style={{fontFamily:'Nunito',fontSize:13,color:navy}}>{label}</Text>
 </View>;
}
export function InputArt(){
 return <View accessible accessibilityLabel="WhatsApp mesajı, PDF, ekran görüntüsü, not ve el yazısı" style={{padding:14,gap:12,borderRadius:28,backgroundColor:cream}}>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,justifyContent:'center'}}>
     <Paper label="WhatsApp" icon="logo-whatsapp" color="#128C4A" rotate="-5deg"/>
     <Paper label="PDF" icon="document-text-outline" rotate="5deg"/>
     <Paper label="Ekran görüntüsü" icon="images-outline" color="#557DB9" rotate="3deg"/>
     <Paper label="Not" icon="create-outline" color="#996B21" rotate="-4deg"/>
   </View>
   <View style={{alignSelf:'center',backgroundColor:'#FFE9B9',borderRadius:12,paddingHorizontal:18,paddingVertical:10,transform:[{rotate:'-3deg'}]}}>
    <Text style={{fontStyle:'italic',fontFamily:'Nunito',fontSize:17,color:navy}}>Yarın gezi var…</Text>
   </View>
 </View>;
}
export function CalendarArt(){
 return <View accessible accessibilityLabel="Haftalık ders programı ve akademik takvim" style={{gap:12,padding:18,borderRadius:28,backgroundColor:cream}}>
   <View style={{padding:14,backgroundColor:'#FFF',borderRadius:16,gap:8,transform:[{rotate:'-3deg'}]}}>
     <Text style={{fontFamily:'Nunito',color:navy}}>Ders programı</Text>
     <View style={{flexDirection:'row',gap:5}}>
       {['Pzt','Sal','Çar','Per','Cum'].map((day,i)=><View key={day} style={{flex:1,gap:5}}><Text style={{fontSize:10,color:navy,textAlign:'center'}}>{day}</Text>{[0,1,2].map(j=><View key={j} style={{height:12,borderRadius:4,backgroundColor:['#E9EEF6','#FFE0D3','#FFE9B9'][(i+j)%3]}}/>)}</View>)}
     </View>
   </View>
   <View style={{padding:14,backgroundColor:'#FFF',borderRadius:16,gap:8,transform:[{rotate:'3deg'}]}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Glyph name="calendar-outline" color="#FF6F61"/><Text style={{fontFamily:'Nunito',color:navy}}>Akademik takvim</Text></View>
     {['Dönem başlangıcı','Ara tatil','Sınav haftası'].map((label,i)=><View key={label} style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:7,height:7,borderRadius:4,backgroundColor:['#FF6F61','#FFD166','#557DB9'][i]}}/><Text style={{fontFamily:'Inter',fontSize:12,color:navy}}>{label}</Text></View>)}
   </View>
 </View>;
}
