// No persistent private storage on the shared LAN preview.
export const Archive = () => null;
export async function retain() {
  throw Error('UNAVAILABLE');
}
export async function loadBook():Promise<undefined>{return undefined}
export async function saveBook(){throw Error('UNAVAILABLE')}
export async function deleteLocalAccount(_owner:string){}
