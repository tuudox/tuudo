import {useCallback,useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {defaultShiftPlanner,isShiftPlannerData,type ShiftPlannerData} from './shift-schedule';

const storageKey='tuudo.demo.shift-planner.v1';
function readDemo():ShiftPlannerData{try{const parsed=JSON.parse(localStorage.getItem(storageKey)||'null');return isShiftPlannerData(parsed)?parsed:defaultShiftPlanner();}catch{return defaultShiftPlanner();}}
export function useShiftPlanner(userId?:string){
  const [data,setData]=useState<ShiftPlannerData>(()=>userId?defaultShiftPlanner():readDemo());
  const [version,setVersion]=useState(0),[loading,setLoading]=useState(Boolean(userId&&supabase)),[busy,setBusy]=useState(false),[error,setError]=useState(userId&&!supabase?'A conexão com sua conta não está disponível.':'');
  const load=useCallback(async(signal?:AbortSignal)=>{
    if(!userId||!supabase)return null;
    return supabase.from('shift_planner_state').select('state,version').eq('user_id',userId).abortSignal(signal||AbortSignal.timeout(8000)).maybeSingle();
  },[userId]);
  const applyLoaded=useCallback((row:{state:unknown;version:number}|null,loadError:unknown)=>{
    if(loadError){setError('Não foi possível carregar suas escalas.');}
    else if(row){if(isShiftPlannerData(row.state))setData(row.state);setVersion(row.version);setError('');}
    else{setData(defaultShiftPlanner());setVersion(0);setError('');}
    setLoading(false);
  },[]);
  const refresh=useCallback(async()=>{
    if(!userId)return;
    if(!supabase)return;
    setLoading(true);setError('');
    try{const result=await load();if(result)applyLoaded(result.data,result.error);}
    catch{applyLoaded(null,new Error('timeout'));}
  },[userId,load,applyLoaded]);
  useEffect(()=>{
    if(!userId)return;
    if(!supabase)return;
    let active=true;const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),8000);
    void load(controller.signal).then(result=>{if(active&&result)applyLoaded(result.data,result.error);}).catch(()=>{if(active)applyLoaded(null,new Error('timeout'));}).finally(()=>window.clearTimeout(timeout));
    return()=>{active=false;window.clearTimeout(timeout);controller.abort();};
  },[userId,load,applyLoaded]);
  const save=useCallback(async(next:ShiftPlannerData)=>{
    setBusy(true);setError('');
    try{
      if(userId){
        if(!supabase)throw new Error('A conexão com sua conta não está disponível.');
        const result=version===0
          ?await supabase.from('shift_planner_state').insert({user_id:userId,version:1,state:next}).abortSignal(AbortSignal.timeout(8000)).select('version').single()
          :await supabase.from('shift_planner_state').update({version:version+1,state:next,updated_at:new Date().toISOString()}).eq('user_id',userId).eq('version',version).abortSignal(AbortSignal.timeout(8000)).select('version').maybeSingle();
        if(result.error)throw result.error;
        if(!result.data)throw new Error('A escala foi alterada em outro aparelho. Recarregue os dados antes de salvar.');
        setVersion(result.data.version);
      }else localStorage.setItem(storageKey,JSON.stringify(next));
      setData(next);return true;
    }catch(reason){setError(reason instanceof Error&&reason.message.includes('outro aparelho')?reason.message:'Não foi possível salvar. Verifique sua conexão e tente novamente.');return false;}
    finally{setBusy(false);}
  },[userId,version]);
  return{data,loading,busy,error,save,refresh};
}
