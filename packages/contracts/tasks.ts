// Keep this allowlist in sync with private.plan_is_task.
const tasks=new Set(['Ödev','Proje','Ödeme','Malzeme','İzin ve onay','İzin','Hatırlatma']);
export function isTask(category:string){
  return tasks.has(category);
}
type DatedItem={category:string;due_date:string|null;end_date?:string|null};
function datePassed(item:DatedItem,today:string){
  return !!item.due_date && (item.end_date || item.due_date)<today;
}
export function isOverdueTask(item:DatedItem,today:string){
  return isTask(item.category)&&datePassed(item,today);
}
export function isPastEvent(item:DatedItem,today:string){
  return !isTask(item.category)&&datePassed(item,today);
}
export function canToggle(item:{category:string;status:string}){
  // Keep the ability to restore events completed in older versions.
  return item.status==='completed' || (item.status==='confirmed' && isTask(item.category));
}
