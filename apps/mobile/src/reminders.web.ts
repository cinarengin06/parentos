// Browser demo has no device permission or background scheduler.
export async function scheduled():Promise<string[]>{return []}
export async function cancelReminder(_id:string){}
export async function scheduleReminder(_id:string,_at:number){return false}
export async function clearReminders(_localOnly=false){}
export function briefEnabled(){return false}
export async function syncBrief(_rows:unknown,_enable?:boolean){return false}

export async function syncUpcoming(_rows:unknown,_request=false){return false}
export function watchCalendar(_open:(day:string,item?:string)=>void){return ()=>{}}
