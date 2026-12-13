export class NoticeError extends Error {}
type BrowserReader=(progress:(message:string)=>void)=>Promise<string|null>;
let reader:BrowserReader|undefined;
export function registerReader(implementation:BrowserReader){reader=implementation}
export function canReadNotice(){return !!reader}
export async function readNotice(progress:(message:string)=>void){
 if(!reader)throw new NoticeError('Belge okuyucu yüklenemedi.');
 try{return await reader(progress)}
 catch(error){
   if(error instanceof NoticeError)throw error;
   throw new NoticeError('Dosya okunamadı. Şifresiz PDF veya net bir PNG/JPEG seç. Bağlantını kontrol et.');
 }
}
