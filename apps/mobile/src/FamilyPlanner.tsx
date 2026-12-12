import {useMemo} from 'react';
import {Planner,type Store} from './Planner';
import {supabase} from './supabase';

export function FamilyPlanner({family}:{family:string}){
 const store=useMemo<Store>(()=>({
   async list(){
     const {data,error}=await supabase.from('inbox_items')
      .select('id,sanitized_text,due_date,category,status')
      .eq('family_id',family).in('status',['confirmed','completed']).not('category','is',null).order('created_at',{ascending:false});
     if(error)throw error;
     return data;
   },
   async save(items){
     const {data,error}=await supabase.rpc('save_plan',{p_family:family,p_items:items});
     if(error)throw error;
     return data;
   },
   async change(id,state){
     const {error}=await supabase.rpc('set_plan_state',{p_item:id,p_state:state});
     if(error)throw error;
   }
 }),[family]);
 return <Planner store={store}/>;
}
