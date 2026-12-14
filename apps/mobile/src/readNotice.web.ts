export class NoticeError extends Error {}
export type InputMode = 'file' | 'camera' | 'gallery';
export type Original = {
  text: string;
  uri?: string;
  pdf?: boolean;
  release?: () => void;
  open?: () => Promise<void>;
};
type Reader = (progress: (s: string) => void, mode: InputMode) => Promise<Original | null>;
let reader: Reader | undefined;
let prepare: (() => void) | undefined;
export function warmReader() { prepare?.(); }
export function registerReader(implementation: Reader, warmUp?: () => void) {
  prepare = warmUp;
  reader = implementation;
}
export function canReadNotice() {
  return !!reader;
}
export async function readOriginal(mode: InputMode, progress: (s: string) => void) {
  if (!reader) throw new NoticeError('Belge okuyucu yüklenemedi.');
  return reader(progress, mode);
}
export async function readNotice(progress: (s: string) => void) {
  const original = await readOriginal('file', progress);
  original?.release?.();
  return original?.text ?? null;
}
