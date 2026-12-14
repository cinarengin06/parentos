import { requireOptionalNativeModule } from 'expo';
import { getDocumentAsync } from 'expo-document-picker';
import * as Picker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

export class NoticeError extends Error {}
type Reader = { read: (uri: string, pdf: boolean) => Promise<string> };
const reader = requireOptionalNativeModule<Reader>('NoticeReader');
export function canReadNotice() {
  return !!reader;
}
export type InputMode = 'file' | 'camera' | 'gallery';
export type Original = {
  text: string;
  uri?: string;
  pdf?: boolean;
  release?: () => void;
  open?: () => Promise<void>;
};
export async function readOriginal(
  mode: InputMode,
  progress: (s: string) => void,
): Promise<Original | null> {
  if (!reader) throw new NoticeError('Dosya okuma özel uygulama sürümünde kullanılabilir.');
  if (mode === 'camera' && !(await Picker.requestCameraPermissionsAsync()).granted)
    throw new NoticeError('Kamera izni verilmedi.');
  const picked =
    mode === 'file'
      ? await getDocumentAsync({
          type: ['application/pdf', 'image/jpeg', 'image/png'],
          copyToCacheDirectory: true,
          multiple: false,
        })
      : mode === 'gallery'
        ? await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
        : await Picker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  if (picked.canceled) return null;
  const asset = picked.assets[0],
    file = new File(asset.uri);
  if (!file.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/'))
    throw new NoticeError('Dosya açılamadı.');
  const release = () => {
    try {
      if (file.exists) file.delete();
    } catch {}
  };
  try {
    if (!file.size || file.size > 10485760)
      throw new NoticeError('En fazla 10 MB boyutunda bir dosya seç.');
    const pdf = asset.mimeType === 'application/pdf' || /\.pdf$/i.test(asset.uri);
    progress('Belge cihazda okunuyor…');
    const text = (await reader.read(file.uri, pdf)).trim();
    if (!text || text.length > 20000)
      throw new NoticeError('Metin boş veya çok uzun. Daha net ve kısa bir belge seç.');
    return {
      text,
      uri: file.uri,
      pdf,
      release,
      open: async () => Sharing.shareAsync(file.uri, { dialogTitle: 'Orijinal belge' }),
    };
  } catch (error) {
    release();
    throw error;
  }
}
export async function readNotice(progress: (s: string) => void) {
  const original = await readOriginal('file', progress);
  original?.release?.();
  return original?.text ?? null;
}

// The native reader needs no browser worker.
export function warmReader() {}
