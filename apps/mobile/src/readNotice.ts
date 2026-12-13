import {requireOptionalNativeModule} from 'expo';
import {getDocumentAsync} from 'expo-document-picker';
import {File,Paths} from 'expo-file-system';

export class NoticeError extends Error {}
type Reader={read:(uri:string,pdf:boolean)=>Promise<string>};
const reader=requireOptionalNativeModule<Reader>('NoticeReader');
export function canReadNotice(){return true}
export async function readNotice(_progress?:(message:string)=>void){
  if(!reader)throw new NoticeError('Bu sürümde belge okuyucu yok. Metni yapıştırabilirsin.');
  const picked=await getDocumentAsync({type:['application/pdf','image/jpeg','image/png'],copyToCacheDirectory:true,multiple:false});
  if(picked.canceled)return null;
  const asset=picked.assets[0];
  const file=new File(asset.uri);
  if(!file.uri.startsWith(Paths.cache.uri.replace(/\/$/,'')+'/'))throw new NoticeError('Dosya açılamadı.');
  try{
    if(!file.size||file.size>10485760)throw new NoticeError('En fazla 10 MB boyutunda bir dosya seç.');
    const pdf=asset.mimeType==='application/pdf'||/\.pdf$/i.test(asset.name);
    const text=await reader.read(file.uri,pdf).catch(()=>{throw new NoticeError('Dosya okunamadı. Şifresiz, en fazla 6 sayfalık PDF veya net bir PNG/JPEG seç.')});
    if(!text.trim())throw new NoticeError('Metin bulunamadı. Daha net bir görsel seç.');
    if(text.length>20000)throw new NoticeError('Metin çok uzun. Yalnızca ilgili sayfayı seç.');
    return text.trim();
  }finally{
    try{if(file.exists)file.delete()}catch{/* Only the picker cache copy is eligible. */}
  }
}
