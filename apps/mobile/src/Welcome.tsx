import React,{useEffect,useRef} from 'react';
import {Animated,Image,Pressable,ScrollView,Text,View,Platform} from 'react-native';

export function Welcome({email,family,demo}:{email:()=>void;family:()=>void;demo:()=>void}){
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{Animated.timing(progress,{toValue:1,duration:320,useNativeDriver:true}).start()},[progress]);
 const en=(Intl.DateTimeFormat().resolvedOptions().locale||'tr').toLowerCase().startsWith('en');
 const c={bg:'#F6F5EF',ink:'#25312D',green:'#284D46',gold:'#E9B875'};
 function action(label:string,onPress:()=>void,primary=false){
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>({minHeight:52,borderRadius:28,
    alignItems:'center',justifyContent:'center',backgroundColor:primary?c.green:'transparent',
    borderWidth:primary?0:1,borderColor:'#D8E1D8',opacity:pressed?0.7:1,paddingHorizontal:14})}>
    <Text style={{color:primary?'#FFFFFF':c.ink,fontSize:16,fontWeight:'700',textAlign:'center'}}>{label}</Text>
  </Pressable>;
 }
 return <ScrollView contentContainerStyle={{flexGrow:1,backgroundColor:c.bg,paddingHorizontal:24,paddingVertical:24,justifyContent:'center'}}>
  <Animated.View style={{maxWidth:480,width:'100%',alignSelf:'center',gap:20,opacity:progress,transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
   <Text accessibilityRole="header" style={{fontSize:25,fontWeight:'800',color:c.green}}>Plan<Text style={{color:c.gold}}>O</Text></Text>
   <View style={{flexDirection:'row',alignItems:'center',minHeight:260}}>
    <View style={{flex:1,zIndex:1}}>
      <Text style={{color:c.ink,fontSize:29,lineHeight:34,fontWeight:'800'}}>{en?"Let’s create your child’s school plan together":"Çocuğunuzun eğitim planını birlikte oluşturalım"}</Text>
      <Text style={{color:'#53645D',fontSize:15,lineHeight:22,marginTop:12}}>{en?'Add school information and make PlanO your own.':'Okuldan gelen bilgileri ekleyerek PlanO’yu kişiselleştirin.'}</Text>
    </View>
    <Image accessible={false} source={require('../assets/onboarding-welcome.png')} resizeMode="contain" style={{width:'49%',height:230,marginLeft:-8}}/>
   </View>
   <View style={{gap:12}}>
    {action(en?'Continue with email':'E-posta ile giriş',email,true)}
    {action(en?'Sign in with family code':'Aile kodu ile giriş',family)}
    {action(en?'Explore sample plans prepared by PlanO':'PlanO’nun hazırladığı örnek planlar için tıkla!',demo)}
   </View>
  </Animated.View>
 </ScrollView>;
}
