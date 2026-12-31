import {randomUUID} from 'expo-crypto';
import {ensureAiConsent} from './aiConsent';
import { supabase } from './supabase';
export const supportsCloud = true;
export async function requestGemini(text: string, demo = false, calendarMode?:'weekly'|'academic'|'competition'|'document'|'menuDocument') {
  await ensureAiConsent();
  if (demo) {
    const { data, error } = await supabase.functions.invoke('demo-notice', {
      body: { text, calendarMode, consent: 'demo-text-v1' },
    });
    if (error?.context?.status === 429) throw Error('DEMO_LIMIT');
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase.functions.invoke('analyze-notice', {
    body: { text, calendarMode, requestId:randomUUID(), consent: 'parent-text-v1' },
  });
  if (error) throw error;
  return data;
}
