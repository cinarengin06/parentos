import {supabase} from './supabase';
import type {Book,School} from './school';

export async function loadSharedSchool(familyId:string, local:Book, childIds:string[]):Promise<Book>{
  const legacy=childIds.filter(id=>local.schools[id]).map(id=>({
    family_id:familyId, child_id:id, plan:local.schools[id],
  }));
  if(legacy.length){
    const {error}=await supabase.from('family_school_plans').upsert(legacy,{onConflict:'family_id,child_id',ignoreDuplicates:true});
    if(error)throw error;
  }
  const {data,error}=await supabase.from('family_school_plans').select('child_id,plan').eq('family_id',familyId);
  if(error)throw error;
  return {...local,schools:Object.fromEntries((data??[]).map(row=>[row.child_id,row.plan as School]))};
}

export async function saveSharedSchool(familyId:string, previous:Book, next:Book){
  const changed=Object.entries(next.schools)
    .filter(([id,plan])=>JSON.stringify(previous.schools[id])!==JSON.stringify(plan))
    .map(([id,plan])=>({family_id:familyId,child_id:id,plan}));
  if(!changed.length)return;
  const {error}=await supabase.from('family_school_plans').upsert(changed,{onConflict:'family_id,child_id'});
  if(error)throw error;
}
