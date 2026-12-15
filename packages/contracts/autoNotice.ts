import { GeminiProvider, redactNotice } from './gemini.ts';
import { analyze, LocalProvider } from './semantic.ts';

export async function autoNotice(text: string, names: string[], enabled: boolean,
  request: (text: string) => Promise<unknown>) {
  let warning = '';
  if (enabled) {
    try {
      const doc = await analyze(redactNotice(text, names), new GeminiProvider(request));
      return { doc, remote: true, warning };
    } catch (error) {
      warning = error instanceof Error && error.message === 'DEMO_LIMIT'
        ? 'Deneme kotası doldu. Cihazdaki analiz gösteriliyor.'
        : 'Gemini analizi tamamlanamadı. Cihazdaki analiz gösteriliyor.';
    }
  }
  return { doc: await analyze(text, new LocalProvider(names)), remote: false, warning };
}
