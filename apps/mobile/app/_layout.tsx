import * as SplashScreen from 'expo-splash-screen';
import {ThemeProvider} from '../src/Design';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { AppState, Text, View } from 'react-native';
import { supabase, supabaseConfigured } from '../src/supabase';
void SplashScreen.preventAutoHideAsync().catch(()=>{});
export default function Layout() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
    Nunito: require('@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf'),
    Inter: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    InterBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
  });
  useEffect(() => { if(!supabaseConfigured){void SplashScreen.hideAsync().catch(()=>{});return;} const update = (state: string) => { if(state === 'active') supabase.auth.startAutoRefresh(); else supabase.auth.stopAutoRefresh(); }; update(AppState.currentState); const sub=AppState.addEventListener('change',update); return ()=>{sub.remove();supabase.auth.stopAutoRefresh();}; }, []);
  if(!supabaseConfigured)return <View style={{flex:1,justifyContent:'center',padding:28,backgroundColor:'#FFFCFA'}}><Text accessibilityRole="alert" style={{fontSize:20,color:'#172846'}}>Uygulama şu anda başlatılamıyor. Lütfen daha sonra tekrar dene veya destekle iletişime geç.</Text></View>;
  return loaded || error ? <ThemeProvider><Stack screenOptions={{headerShown:false,gestureEnabled:true}}/></ThemeProvider> : null;
}
