import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../src/supabase';
export default function Layout() {
  useEffect(() => { const update = (state: string) => { if(state === 'active') supabase.auth.startAutoRefresh(); else supabase.auth.stopAutoRefresh(); }; update(AppState.currentState); const sub=AppState.addEventListener('change',update); return ()=>{sub.remove();supabase.auth.stopAutoRefresh();}; }, []);
  return <Stack screenOptions={{headerShown:false}}/>;
}
