export function sharedText(value: string) {
  const text = value.trim();
  if (!text || text.length > 20000) throw Error('INVALID_SHARE');
  return { text, linkOnly: /^https?:\/\/\S+$/i.test(text) };
}
