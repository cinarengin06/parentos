// Browser demo has no device permission or background scheduler.
export async function scheduled():Promise<string[]>{return []}
export async function cancelReminder(_id:string){}
export async function scheduleReminder(_id:string,_at:number,_details?:unknown){return false}
export async function clearReminders(_localOnly=false){}
export async function clearManualReminders(){}
export async function reconcileReminders(_rows:unknown){}
export function watchCalendar(_open:(day:string,item?:string)=>void,_openNotes?:()=>void){return ()=>{}}
export async function syncMeetingNotes(_alerts:unknown,_current:()=>boolean){}

export async function syncDefaultReminders(_rows:unknown,_schools:unknown,_current:()=>boolean){}
