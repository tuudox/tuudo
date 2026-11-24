import { useEffect,useEffectEvent,useRef,useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Database } from '../../lib/database.types';
import { validateTrainingPlan,type TrainingPlan } from './workout-plan';

type Cached={state:TrainingPlan;base:string|null;dirty:boolean};
const demoKey='tuudo.demo.training-plan.v1';
function key(userId:string){return `tuudo.training.offline.v1.${userId}`;}
function read(userId?:string):Cached|null{try{const raw=localStorage.getItem(userId?key(userId):demoKey);if(!raw)return null;const data=JSON.parse(raw);if(userId&&(typeof data.dirty!=='boolean'||data.base!==null&&typeof data.base!=='string'))return null;return userId?{...data,state:validateTrainingPlan(data.state)}:{state:validateTrainingPlan(data),base:null,dirty:false};}catch{return null;}}

export function useTrainingPlan(userId:string|undefined){
  const [initialCache]=useState(()=>read(userId));
  const baseRef=useRef<string|null>(initialCache?.base||null);
  const readingRef=useRef(false);
  const syncingRef=useRef(false);
  const writingDirectlyRef=useRef(false);
  const [plan,setPlan]=useState<TrainingPlan|null>(initialCache?.state||null);
  const [pendingSync,setPendingSync]=useState(Boolean(initialCache?.dirty));
  const [loading,setLoading]=useState(Boolean(userId&&!initialCache));
  const [error,setError]=useState(''),[status,setStatus]=useState('');
  const [conflict,setConflict]=useState<{remote:TrainingPlan|null;stamp:string|null}|null>(null);
  async function syncPending(verified=false){
    if(!userId||!supabase||syncingRef.current||readingRef.current||(!verified&&conflict)||!navigator.onLine)return;
    syncingRef.current=true;
    try{
      while(navigator.onLine){
        const cached=read(userId);
        if(!cached?.dirty)return;
        const next=validateTrainingPlan(cached.state);
        const stamp=new Date().toISOString();
        const row={user_id:userId,schema_version:1,state:next as unknown as Database['public']['Tables']['training_plans']['Insert']['state'],updated_at:stamp};
        const controller=new AbortController();
        const timeout=window.setTimeout(()=>controller.abort(),8000);
        const request=cached.base
          ?supabase.from('training_plans').update({schema_version:row.schema_version,state:row.state,updated_at:stamp}).eq('user_id',userId).eq('updated_at',cached.base).select('updated_at').abortSignal(controller.signal)
          :supabase.from('training_plans').insert(row).select('updated_at').abortSignal(controller.signal);
        let result;
        try{result=await request;}finally{window.clearTimeout(timeout);}
        if(result.error){setPendingSync(true);setStatus('Treino salvo neste aparelho. A sincronização será retomada quando a conexão estabilizar.');return;}
        if(!result.data?.length){
          setPendingSync(true);setStatus('Treino salvo neste aparelho. A conta mudou; sincronize novamente para comparar as versões.');
          return;
        }
        const savedBase=result.data[0].updated_at;
        baseRef.current=savedBase;
        const latest=read(userId);
        if(!latest) return;
        const same=JSON.stringify(latest.state)===JSON.stringify(next);
        try{localStorage.setItem(key(userId),JSON.stringify({state:latest.state,base:savedBase,dirty:!same}));}catch{}
        if(same){setPendingSync(false);setStatus('Treino sincronizado na conta TUUDO.');return;}
        setPendingSync(true);
      }
    }catch{
      setPendingSync(true);setStatus('Treino salvo neste aparelho. A sincronização será retomada quando a conexão estabilizar.');
    }finally{syncingRef.current=false;}
  }
  async function load(){
    // A leitura disparada por focus/visibility/online não deve comparar uma
    // cópia local ainda em sincronização com a versão remota intermediária.
    // Essa corrida criava conflitos falsos logo após reconectar.
    if(readingRef.current||syncingRef.current)return;
    readingRef.current=true;setError('');
    try{
    if(!userId||!supabase){setLoading(false);return;}
    if(!navigator.onLine){setLoading(false);setStatus('Sem internet. Alterações serão guardadas neste aparelho até reconectar.');return;}
    const {data,error:loadError}=await supabase.from('training_plans').select('state,updated_at').eq('user_id',userId).abortSignal(AbortSignal.timeout(8000)).maybeSingle();
    // Local changes can be saved while this request is pending.
    const cached=read(userId);
    if(loadError){setError(cached?'Não foi possível atualizar a conta. O planejamento deste aparelho está disponível.':'Não foi possível carregar o planejamento da conta. Tente sincronizar novamente.');return;}
    try{
      const remote=data?.state?validateTrainingPlan(data.state):null;
      if(cached?.dirty){
        setPlan(cached.state);
        if(cached.base!==(data?.updated_at||null)){
        if(remote&&JSON.stringify(remote)===JSON.stringify(cached.state)){
            setPendingSync(false);
            setConflict(null);
            baseRef.current=data?.updated_at||null;
            localStorage.setItem(key(userId),JSON.stringify({state:cached.state,base:baseRef.current,dirty:false}));
            setStatus('Treino sincronizado na conta TUUDO.');
          }else{setPendingSync(true);setConflict({remote,stamp:data?.updated_at||null});setStatus('Existem alterações na conta e neste aparelho. Escolha qual versão manter.');}
        }
        else {setPendingSync(true);setConflict(null);baseRef.current=data?.updated_at||null;setStatus('Treino salvo neste aparelho; sincronizando…');window.setTimeout(()=>void syncPending(true),0);}
      }else{setPendingSync(false);baseRef.current=data?.updated_at||null;setPlan(remote);if(remote){try{localStorage.setItem(key(userId),JSON.stringify({state:remote,base:data!.updated_at,dirty:false}));}catch{setStatus('Conta carregada. Falta espaço para guardar uma cópia offline neste aparelho.');}}}
    }catch(reason){setError(reason instanceof Error?reason.message:'Planejamento inválido.');}
    }catch{setError('Não foi possível atualizar a conta. Tente sincronizar novamente.');}
    finally{readingRef.current=false;setLoading(false);}
  }
  const refresh=useEffectEvent(()=>{void load();});
  useEffect(()=>{
    refresh();
    const reconnect=()=>refresh();
    const onVisible=()=>{if(document.visibilityState==='visible')refresh();};
    const onFocus=()=>refresh();
    const offline=()=>setStatus('Sem internet. Os registros salvos serão sincronizados quando a conexão voltar.');
    window.addEventListener('online',reconnect);
    window.addEventListener('focus',onFocus);
    window.addEventListener('offline',offline);
    document.addEventListener('visibilitychange',onVisible);
    return()=>{
      window.removeEventListener('online',reconnect);
      window.removeEventListener('focus',onFocus);
      window.removeEventListener('offline',offline);
      document.removeEventListener('visibilitychange',onVisible);
    };
  },[userId]);
  useEffect(()=>{
    if(!userId||!pendingSync||conflict)return;
    const timer=window.setInterval(refresh,10000);
    return()=>window.clearInterval(timer);
  },[userId,pendingSync,conflict]);
  async function write(next:TrainingPlan,base:string|null,conditional=false){
    if(!userId||!supabase)throw new Error('Conta indisponível.');
    const stamp=new Date().toISOString();
    const row={user_id:userId,schema_version:1,state:next as unknown as Database['public']['Tables']['training_plans']['Insert']['state'],updated_at:stamp};
    const request=conditional&&base?supabase.from('training_plans').update({schema_version:row.schema_version,state:row.state,updated_at:stamp}).eq('user_id',userId).eq('updated_at',base).select('updated_at'):supabase.from('training_plans').insert(row).select('updated_at');
    const result=await request.abortSignal(AbortSignal.timeout(8000));
    if(result.error)throw new Error('Não foi possível sincronizar. Os registros locais pendentes foram preservados.');
    if(!result.data?.length)throw new Error('A conta mudou durante a sincronização. Reconecte para comparar as versões.');
    baseRef.current=result.data[0].updated_at;setPlan(next);setConflict(null);setPendingSync(false);setError('');setStatus('Planejamento sincronizado na conta TUUDO.');
    try{localStorage.setItem(key(userId),JSON.stringify({state:next,base:baseRef.current,dirty:false}));}catch{
      // The account has confirmed this version. Do not leave an older local copy queued for upload.
      try{localStorage.removeItem(key(userId));}catch{}
      setStatus('Salvo na conta. Falta espaço para guardar uma cópia offline.');
    }
  }
  async function persist(value:TrainingPlan){
    if(writingDirectlyRef.current)throw new Error('Aguarde a gravação na conta terminar e tente novamente.');
    const next=validateTrainingPlan(value);
    if(!userId){localStorage.setItem(demoKey,JSON.stringify(next));setPlan(next);setPendingSync(false);setStatus('Salvo neste dispositivo.');return;}
    const cached=read(userId);
    const base=cached?.base??baseRef.current;
    try{
      localStorage.setItem(key(userId),JSON.stringify({state:next,base,dirty:true}));
    }catch(reason){
      if(!(reason instanceof DOMException)||reason.name!=='QuotaExceededError')throw reason;
      if(!navigator.onLine)throw new Error('Sem espaço para salvar neste aparelho. Reconecte à internet e tente salvar na conta.');
      if(conflict||syncingRef.current||readingRef.current)throw new Error('Sem espaço para a cópia local. Aguarde a sincronização da conta antes de salvar novamente.');
      writingDirectlyRef.current=true;
      syncingRef.current=true;
      try{await write(next,base,Boolean(base));}
      finally{syncingRef.current=false;writingDirectlyRef.current=false;}
      return;
    }
    setPlan(next);
    setPendingSync(true);
    setStatus(navigator.onLine?'Treino salvo neste aparelho; sincronizando…':'Sem conexão. Treino salvo neste aparelho e será sincronizado ao reconectar.');
    if(navigator.onLine&&!conflict)void syncPending();
  }
  async function resolve(useLocal:boolean){
    try{if(!conflict||!userId)return;if(useLocal&&plan)await write(plan,conflict.stamp,Boolean(conflict.stamp));else{if(conflict.remote)localStorage.setItem(key(userId),JSON.stringify({state:conflict.remote,base:conflict.stamp,dirty:false}));else localStorage.removeItem(key(userId));setPlan(conflict.remote);setPendingSync(false);setConflict(null);setStatus('Versão da conta carregada.');}}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível resolver a sincronização.');}
  }
  return {plan,loading,error,status,pendingSync,setError,setStatus,persist,conflict,resolve,retrySync:load};
}
