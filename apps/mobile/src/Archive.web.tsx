// No persistent private storage on the shared LAN preview.
export const Archive = () => null;
export async function retain() {
  throw Error('UNAVAILABLE');
}
