import {SetupFlow} from './SetupFlow';
import {clockTime} from '../../../packages/contracts/notifications';
import { pageSize, type Journal } from './Growth';
import type { Observation } from '../../../packages/contracts/growth';
import {AppState} from 'react-native';
import { useMemo } from 'react';
import { Planner, type Store } from './Planner';
import { supabase } from './supabase';

export function FamilyPlanner({
  owner,
  family,
  profiles,
  exit,
  familyName,
  reload,
  first,
  onboardingStep,
  onOnboardingStep,
}: {
  owner: string;
  family: string;
  exit: () => void;
  familyName: string;
  reload: () => void;
  first: boolean;
  onboardingStep:number|null;
  onOnboardingStep:(step:number)=>Promise<void>;
  profiles: Journal['profiles'];
}) {
  const journal = useMemo<Journal>(
    () => ({
      profiles,
      subscribe(refresh){
        const channel=supabase.channel('family-observations-'+family)
          .on('postgres_changes',{event:'*',schema:'public',table:'child_observations',filter:'family_id=eq.'+family},refresh)
          .subscribe(status=>{if(status==='SUBSCRIBED')refresh()});
        const listener=AppState.addEventListener('change',state=>{if(state==='active')refresh()});
        return ()=>{listener.remove();void supabase.removeChannel(channel)};
      },
      async list(child, start) {
        const { data, error } = await supabase
          .from('child_observations')
          .select('id,child_id,domain,observed_on,note,author_id')
          .eq('family_id', family)
          .eq('child_id', child)
          .order('observed_on', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id')
          .range(start, start + pageSize - 1);
        if (error) throw error;
        return data.map(({author_id,...item})=>({...item,canRemove:author_id===owner})) as Observation[];
      },
      async save(item) {
        const { data, error } = await supabase.rpc('record_observation', {
          p_family: family,
          p_child: item.child_id,
          p_day: item.observed_on,
          p_domain: item.domain,
          p_note: item.note,
        });
        if (error) throw error;
        return data;
      },
      async remove(id) {
        const { data, error } = await supabase.rpc('remove_observation', { p_id: id });
        if (error) throw error;
        return data;
      },
    }),
    [family, profiles, owner],
  );
  const store = useMemo<Store>(
    () => ({
      subscribe(refresh){
        const channel=supabase.channel('family-plan-'+family)
          .on('postgres_changes',{event:'*',schema:'public',table:'family_school_plans',filter:'family_id=eq.'+family},refresh)
          .on('postgres_changes',{event:'*',schema:'public',table:'inbox_items',filter:'family_id=eq.'+family},refresh)
          .on('postgres_changes',{event:'*',schema:'public',table:'family_members',filter:'family_id=eq.'+family},refresh)
          .on('postgres_changes',{event:'*',schema:'public',table:'children',filter:'family_id=eq.'+family},()=>reload())
          .subscribe(status=>{if(status==='SUBSCRIBED')refresh()});
        const listener=AppState.addEventListener('change',state=>{if(state==='active')refresh()});
        return ()=>{listener.remove();void supabase.removeChannel(channel)};
      },
      async list() {
        const { data, error } = await supabase
          .from('inbox_items')
          .select('id,sanitized_text,due_date,category,status,child_id,end_date,details,assignee')
          .eq('family_id', family)
          .in('status', ['confirmed', 'completed'])
          .not('category', 'is', null)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data;
      },
      async save(items) {
        const { data, error } = await supabase.rpc('confirm_inbox', {
          p_family: family,
          p_items: items.map(item=>({...item,time:clockTime(item.time)})),
        });
        if (error) throw error;
        return data;
      },
      async familyCode(){
        const {data,error}=await supabase.rpc('create_family_login_code',{p_family:family});
        if(error)throw error;
        return data as string;
      },
      async members() {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const { data, error } = await supabase
          .from('family_members')
          .select('user_id,role')
          .eq('family_id', family)
          .eq('status', 'active')
          .order('user_id');
        if (error) throw error;
        return data.map((m, i) => ({
          id: m.user_id,
          self: m.user_id === session?.user.id,
          owner: m.role === 'owner',
          label:
            m.user_id === session?.user.id
              ? 'Ben'
              : m.role === 'owner'
                ? 'Aile yöneticisi'
                : 'Veli ' + (i + 1),
        }));
      },
      async assign(id, user) {
        const { error } = await supabase.rpc('assign_plan', { p_item: id, p_member: user });
        if (error) throw error;
      },
      async add(name, grade) {
        const { error } = await supabase.rpc('add_student', {
          p_family: family,
          p_name: name,
          p_grade: grade,
        });
        if (error) throw error;
        reload();
      },
      async setTime(id,time){
        const {error}=await supabase.rpc('set_plan_time',{p_item:id,p_time:clockTime(time)});
        if(error)throw error;
      },
      async change(id, state) {
        const { error } = await supabase.rpc('set_plan_state', { p_item: id, p_state: state });
        if (error) throw error;
      },
    }),
    [family],
  );
  if(onboardingStep!==null&&onboardingStep<5)return <SetupFlow familyId={family} owner={owner} profiles={profiles} step={onboardingStep} advance={onOnboardingStep} store={store}/>;
  return (
    <Planner
      familyId={family}
      owner={owner}
      first={first}
      exit={exit}
      familyName={familyName}
      store={store}
      journal={journal}
    />
  );
}
