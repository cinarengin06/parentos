import React,{useState} from 'react';
import {Image,View} from 'react-native';
import {offset} from '../../../packages/contracts/calendar';
import {Box,Btn,Line,Sheet,T,useColors} from './Design';
import {Glyph} from './Glyph';
import type {Book,Student} from './school';

function formatDay(date:string,weekdayOnly=false){
  return new Intl.DateTimeFormat('tr-TR',weekdayOnly?{weekday:'long',timeZone:'UTC'}:
    {weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
}

export function MealCard({book,students,date,today}:{book:Book;students:Student[];date:string;today:string}){
  const [open,setOpen]=useState(false);
  const c=useColors();
  const monday=offset(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
  const days=Array.from({length:7},(_,index)=>offset(monday,index));
  const hasMenu=(day:string)=>students.some(s=>book.schools[s.id]?.meals?.some(m=>m.date===day));
  const hasWeek = days.some(hasMenu);
  function rows(day:string){
    return students.map(student=>{
      const meals=book.schools[student.id]?.meals?.filter(meal=>meal.date===day);
      if(!meals?.length)return null;
      return <View key={student.id} style={{gap:10}}>
        {students.length>1&&<T bold>{student.display_name}</T>}
        {meals.map(meal=><View key={meal.label} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:6,borderTopWidth:1,borderColor:c.border}}>
          <Glyph name={/kahvalt|sabah/i.test(meal.label)?'sunny-outline':/ikindi|ara öğün/i.test(meal.label)?'nutrition-outline':'restaurant-outline'} color={c.muted}/>
          <View style={{flex:1}}><T bold>{meal.label}</T><T kind="small">{meal.dishes.join(', ').toLocaleLowerCase('tr-TR')}</T></View>
        </View>)}
      </View>;
    });
  }
  return <Box>
    <Line><View style={{flex:1}}><T kind="section">{date===today?'Bugünün yemeği':formatDay(date,true)+' menüsü'}</T></View>
      <Image accessible={false} resizeMode="contain" source={require('../assets/menu-bowl.png')} style={{width:58,height:50}}/></Line>
    {hasMenu(date)?rows(date):<T kind="small">Bu gün için menü eklenmemiş.</T>}
    {hasWeek&&<View style={{alignSelf:'flex-end'}}><Btn compact label="Haftalık menü →" on={()=>setOpen(true)}/></View>}
    {open&&<Sheet title="Haftalık menü" close={()=>setOpen(false)}>
      {days.filter(hasMenu).map(day=><Box key={day}><T bold>{formatDay(day)}</T>{rows(day)}</Box>)}
    </Sheet>}
  </Box>;
}
