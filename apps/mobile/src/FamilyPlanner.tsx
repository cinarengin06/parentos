import {pageSize,type Journal} from './Growth';
import type {Observation} from '../../../packages/contracts/growth';
import {useMemo} from 'react';
import {Planner,type Store} from './Planner';
import {supabase} from './supabase';

export function FamilyPlanner({family,profiles}:{family:string;profiles:Journal['profiles']}){
 const journal=useMemo<Journal>(()=>({
   profiles,
   async latest(child,area,from,to){
     const {data,error}=await supabase.from('child_observations')
       .select('id,child_id,domain,observed_on,note').eq('family_id',family).eq('child_id',child)
       .eq('domain',area).gte('observed_on',from).lte('observed_on',to)
       .order('observed_on',{ascending:false}).order('created_at',{ascending:false}).order('id').limit(1);
     if(error)throw error;
     return data as Observation[];
   },
   async list(child,start){
     const {data,error}=await supabase.from('child_observations')
       .select('id,child_id,domain,observed_on,note').eq('family_id',family).eq('child_id',child)
       .order('observed_on',{ascending:false}).order('created_at',{ascending:false}).order('id')
       .range(start,start+pageSize-1);
     if(error)throw error;
     return data as Observation[];
   },
   async save(item){
     const {data,error}=await supabase.rpc('record_observation',{p_family:family,p_child:item.child_id,p_day:item.observed_on,p_domain:item.domain,p_note:item.note});
     if(error)throw error;
     return data;
   },
   async remove(id){
     const {data,error}=await supabase.rpc('remove_observation',{p_id:id});
     if(error)throw error;
     return data;
   }
 }),[family,profiles]);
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
 return <Planner store={store} journal={journal}/>;
}
