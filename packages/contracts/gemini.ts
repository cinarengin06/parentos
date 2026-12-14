import type { AIProvider } from './ai.ts';
import { analysisSchema, type Analysis } from './semantic.ts';

export function redactNotice(input: string, names: string[]) {
  let text = input.replace(/https?:\/\/\S+|\S+@\S+|(?:\+?\d[ ()-]*){10,}/gi, '[gizlendi]');
  const words = /[a-zA-ZçÇıİğĞöÖşŞüÜÀ-ÿ]+/g;
  const hidden = new Set(names.flatMap(name => name.normalize('NFC').match(words) ?? [])
    .map(word => word.toLocaleLowerCase('tr')));
  text = text.normalize('NFC').replace(words, word =>
    hidden.has(word.toLocaleLowerCase('tr')) ? '[öğrenci]' : word);
  return text.trim();
}

export function validateReport(raw: unknown): Analysis {
  const result = analysisSchema.parse(raw);
  const seen = new Set<string>();
  for (const a of [...result.actions, ...result.suggestions]) {
    const key = JSON.stringify([
      a.title.toLocaleLowerCase('tr').replace(/\s+/g, ' '),
      a.date,
      a.student,
    ]);
    if (seen.has(key)) throw Error('DUPLICATE');
    seen.add(key);
  }
  const changed = new Set<string>();
  for (const c of result.scheduleChanges) {
    const matches = result.actions.filter((a) => a.title === c.title);
    if (
      matches.length !== 1 ||
      changed.has(c.title) ||
      (c.oldEnd && (!c.oldDate || c.oldEnd < c.oldDate)) ||
      (c.cancelled
        ? !!(c.newDate || c.newEnd || matches[0].date)
        : !c.newDate || matches[0].date !== c.newDate || matches[0].end !== c.newEnd) ||
      (c.oldDate && result.actions.some((a) => a.title === c.title && a.date === c.oldDate))
    )
      throw Error('INVALID_CHANGE');
    changed.add(c.title);
  }
  return result;
}

export class GeminiProvider implements AIProvider {
  private request: (text: string) => Promise<unknown>;
  constructor(request: (text: string) => Promise<unknown>) {
    this.request = request;
  }
  async generate(input: string) {
    if (!input.trim() || input.length > 20000) throw Error('INVALID_INPUT');
    return validateReport(await this.request(input));
  }
}
