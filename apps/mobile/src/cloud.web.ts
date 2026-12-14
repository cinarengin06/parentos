// The LAN preview is an unauthenticated guest session.
export const supportsCloud = false;
export async function requestGemini(_text: string): Promise<never> {
  throw Error('SIGN_IN_REQUIRED');
}
