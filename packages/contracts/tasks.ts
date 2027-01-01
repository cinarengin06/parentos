// Keep this allowlist in sync with private.plan_is_task.
const tasks=new Set(['Ödev','Proje','Ödeme','Malzeme','İzin ve onay','İzin','Hatırlatma']);
export function isTask(category:string){
  return tasks.has(category);
}
export function canToggle(item:{category:string;status:string}){
  // Keep the ability to restore events completed in older versions.
  return item.status==='completed' || (item.status==='confirmed' && isTask(item.category));
}
