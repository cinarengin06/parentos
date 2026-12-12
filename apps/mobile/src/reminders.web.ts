// Browser demo has no device permission or background scheduler.
export async function scheduled():Promise<string[]>{return []}
export async function cancelReminder(_id:string){}
export async function scheduleReminder(_id:string,_at:number){return false}
export async function clearReminders(){}
