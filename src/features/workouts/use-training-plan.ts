import { useEffect,useEffectEvent,useRef,useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Database } from '../../lib/database.types';
import { validateTrainingPlan,type TrainingPlan } from './workout-plan';

import {clearTrainingCache,demoKey,readTrainingCache,readTrainingLocal,withTrainingCacheLock,writeTrainingCache} from './training-cache';

export function useTrainingPlan(userId:string|undefined){
  const [initialCache]=useState(()=>readTrainingLocal(userId));
  const baseRef=useRef<string|null>(initialCache?.base||null);
  const readingRef=useRef(false);
  const syncingRef=useRef(false);
  const resolvingRef=useRef(false);
  const [plan,setPlan]=useState<TrainingPlan|null>(initialCache?.state||null);
  const [pendingSync,setPendingSync]=useState(Boolean(initialCache?.dirty));
  const [loading,setLoading]=useState(Boolean(userId&&!initialCache));
  const [checking,setChecking]=useState(false);
  const [resolving,setResolving]=useState<'local'|'account'|null>(null);
  const [error,setError]=useState(''),[status,setStatus]=useState('');
  const [conflict,setConflict]=useState<{remote:TrainingPlan|null;stamp:string|null}|null>(null);
  const hasActiveSession=(value:TrainingPlan|null|undefined)=>Boolean(value?.sessions?.some(session=>!session.finishedAt));
  async function syncPending(verified=false){
    if(!userId||!supabase||syncingRef.current||readingRef.current||(!verified&&conflict)||!navigator.onLine)return;
    syncingRef.current=true;
    try{
      while(navigator.onLine){
        const cached=await withTrainingCacheLock(userId,()=>readTrainingCache(userId));
        if(!cached?.dirty)return;
        const next=cached.state;
        if(hasActiveSession(next)){
          setPendingSync(true);setStatus('Treino salvo neste aparelho. A sincronização será feita ao finalizar a sessão.');return;
        }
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
          setPendingSync(true);setStatus('Treino salvo neste aparelho. Atualizando a conta com esta versão…');
          window.setTimeout(()=>void load(),0);
          return;
        }
        const savedBase=result.data[0].updated_at;
        baseRef.current=savedBase;
        const same=await withTrainingCacheLock(userId,async()=>{
          const latest=await readTrainingCache(userId);
          if(!latest)return true;
          const acknowledged=cached.revision
            ?latest.revision===cached.revision
            :JSON.stringify(latest.state)===JSON.stringify(next);
          await writeTrainingCache(userId,{...latest,base:savedBase,dirty:!acknowledged});
          return acknowledged;
        });
        if(same){setPendingSync(false);setStatus('Treino sincronizado na conta TUUDO.');return;}
        setPendingSync(true);
      }
    }catch{
      setPendingSync(true);setStatus('Treino salvo neste aparelho. A sincronização será retomada quando a conexão estabilizar.');
    }finally{syncingRef.current=false;}
  }
  async function load(){
    if(!userId||!supabase||readingRef.current||syncingRef.current)return;
    readingRef.current=true;
    setChecking(true);
    setError('');
    try{
      if(!initialCache&&loading){
        const local=await withTrainingCacheLock(userId,()=>readTrainingCache(userId));
        if(local){
          baseRef.current=local.base;
          setPlan(local.state);
          setPendingSync(local.dirty);
          setLoading(false);
        }
      }
      if(!navigator.onLine){
        setStatus('Sem internet. Alterações serão guardadas neste aparelho até reconectar.');
        return;
      }
      const localBeforeRead=await withTrainingCacheLock(userId,async()=>{
        const cached=await readTrainingCache(userId);
        if(!cached||!hasActiveSession(cached.state)||cached.dirty)return cached;
        const local={...cached,dirty:true,revision:crypto.randomUUID()};
        await writeTrainingCache(userId,local);
        return local;
      });
      if(localBeforeRead?.dirty&&hasActiveSession(localBeforeRead.state)){
        baseRef.current=localBeforeRead.base;
        setPlan(localBeforeRead.state);setPendingSync(true);setConflict(null);
        setStatus('Treino salvo neste aparelho. A sincronização será feita ao finalizar a sessão.');
        return;
      }
      const {data,error:loadError}=await supabase.from('training_plans').select('state,updated_at').eq('user_id',userId).abortSignal(AbortSignal.timeout(8000)).maybeSingle();
      // Read again because the user may have recorded sets during the request.
      await withTrainingCacheLock(userId,async()=>{
        const cached=await readTrainingCache(userId);
        if(loadError){
          setError(cached?'Não foi possível atualizar a conta. O planejamento deste aparelho está disponível.':'Não foi possível carregar o planejamento da conta. Tente sincronizar novamente.');
          return;
        }
        const remote=data?.state?validateTrainingPlan(data.state):null;
        const stamp=data?.updated_at??null;
        if(cached&&hasActiveSession(cached.state)){
          const local=cached.dirty?cached:{...cached,dirty:true,revision:crypto.randomUUID()};
          if(!cached.dirty)await writeTrainingCache(userId,local);
          baseRef.current=local.base;
          setPlan(local.state);setPendingSync(true);setConflict(null);
          setStatus('Treino salvo neste aparelho. A sincronização será feita ao finalizar a sessão.');
          return;
        }
        if(!cached?.dirty){
          setPendingSync(false);
          setConflict(null);
          baseRef.current=stamp;
          setPlan(remote);
          if(remote){
            try{await writeTrainingCache(userId,{state:remote,base:stamp,dirty:false});}
            catch{setStatus('Conta carregada. Falta espaço para guardar uma cópia offline neste aparelho.');}
          }
          return;
        }

        setPlan(cached.state);
        if(cached.base===stamp){
          setPendingSync(true);
          setConflict(null);
          baseRef.current=stamp;
          setStatus('Treino salvo neste aparelho; sincronizando…');
          window.setTimeout(()=>void syncPending(true),0);
        }else if(remote&&JSON.stringify(remote)===JSON.stringify(cached.state)){
          await writeTrainingCache(userId,{...cached,base:stamp,dirty:false});
          baseRef.current=stamp;
          setPendingSync(false);
          setConflict(null);
          setStatus('Treino sincronizado na conta TUUDO.');
        }else{
          await writeTrainingCache(userId,{...cached,base:stamp,dirty:true});
          baseRef.current=stamp;
          setPlan(cached.state);
          setPendingSync(true);
          setConflict(null);
          setStatus('Alteração deste aparelho detectada. Atualizando a conta TUUDO…');
          window.setTimeout(()=>void syncPending(true),0);
        }
      });
    }catch{
      setError('Não foi possível atualizar a conta. Tente sincronizar novamente.');
    }finally{
      readingRef.current=false;
      setChecking(false);
      setLoading(false);
    }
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
    try{await withTrainingCacheLock(userId,()=>writeTrainingCache(userId,{state:next,base:baseRef.current,dirty:false}));}
    catch{setStatus('Salvo na conta. Falta espaço para guardar uma cópia offline.');}
  }
  async function persist(value:TrainingPlan){
    const next=validateTrainingPlan(value);
    if(!userId){localStorage.setItem(demoKey,JSON.stringify(next));setPlan(next);setPendingSync(false);setStatus('Salvo neste dispositivo.');return;}
    try{
      await withTrainingCacheLock(userId,async()=>{
        const cached=await readTrainingCache(userId);
        await writeTrainingCache(userId,{state:next,base:cached?.base??baseRef.current,dirty:true,revision:crypto.randomUUID()});
      });
    }catch{
      throw new Error('Não foi possível salvar a alteração neste aparelho. Confira o espaço disponível e tente novamente.');
    }
    setPlan(next);
    setPendingSync(true);
    setStatus(navigator.onLine?'Treino salvo neste aparelho; sincronizando…':'Sem conexão. Treino salvo neste aparelho e será sincronizado ao reconectar.');
    if(navigator.onLine&&!conflict)void syncPending();
  }
  async function resolve(useLocal:boolean){
    if(!conflict||!userId||resolvingRef.current)return;
    const choice=useLocal?'local':'account';
    resolvingRef.current=true;
    setResolving(choice);setError('');
    setStatus(useLocal?'Enviando a ficha deste aparelho…':'Carregando a ficha da conta…');
    try{if(useLocal&&plan)await write(plan,conflict.stamp,Boolean(conflict.stamp));else{const remote=conflict.remote;await withTrainingCacheLock(userId,()=>remote?writeTrainingCache(userId,{state:remote,base:conflict.stamp,dirty:false}):clearTrainingCache(userId));setPlan(conflict.remote);setPendingSync(false);setConflict(null);setStatus('Versão da conta carregada.');}}
    catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível resolver a sincronização.');setStatus('A ficha deste aparelho continua salva. Tente novamente quando a conexão estiver estável.');}
    finally{resolvingRef.current=false;setResolving(null);}
  }
  return {plan,loading,error,status,pendingSync,checking,resolving,setError,setStatus,persist,conflict,resolve,retrySync:load};
}
