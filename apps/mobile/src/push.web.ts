export async function enablePush(){return false}
export async function disablePush(){}
export function pushRegistered(){return false}
export async function categories(){}
export async function notificationAction(_response:unknown){}

export const notificationChannel='family-updates';
export async function ensureChannel(){}
export function watchPushRegistration(_onRegistered?:()=>void){return ()=>{}}
