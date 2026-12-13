import { supabase } from './supabase';
export const supportsCloud = true;
export async function requestGemini(text: string) {
  const { data, error } = await supabase.functions.invoke('analyze-notice', {
    body: { text, consent: 'parent-text-v1' },
  });
  if (error) throw error;
  return data;
}
