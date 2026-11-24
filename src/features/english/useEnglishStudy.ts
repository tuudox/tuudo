import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { emptyEnglishStudy, normalizeEnglishStudy, type EnglishStudy } from './english-data';

const localKey=(userId?:string)=>userId?`tuudo.english.study.v1.${userId}`:'tuudo.demo.english.study.v1';
const pendingKey=(userId:string)=>`tuudo.english.pending.v1.${userId}`;
function readLocal(userId?:string):EnglishStudy{
  try{return normalizeEnglishStudy(JSON.parse(localStorage.getItem(localKey(userId))||'null'));}
  catch{return structuredClone(emptyEnglishStudy);}
}

export function useEnglishStudy(userId?:string){
  const [state,setState]=useState<EnglishStudy>(()=>readLocal(userId));
  const [status,setStatus]=useState<'loading'|'saving'|'saved'|'error'>(()=>userId?'loading':'saved');
  const [error,setError]=useState('');
  const [statusForUser,setStatusForUser]=useState<string|null>(userId||null);
  const loadedFor=useRef<string|null>(userId||null);
  const loadedAt=useRef<string|null>(null);
  const saveQueue=useRef<Promise<void>>(Promise.resolve());
  const update=useCallback((next:EnglishStudy)=>{
    const clean=normalizeEnglishStudy(next);setState(clean);
    try{localStorage.setItem(localKey(userId),JSON.stringify(clean));if(userId)localStorage.setItem(pendingKey(userId),'1');}
    catch{setError('Não foi possível guardar o progresso neste aparelho.');setStatus('error');}
  },[userId]);

  useEffect(()=>{
    if(!userId){loadedFor.current=null;loadedAt.current=null;return;}
    const client=supabase;
    if(!client)return;
    let active=true;loadedFor.current=null;
    void (async()=>{
      try{
        const {data,error:loadError}=await client.from('english_study').select('state,updated_at').eq('user_id',userId).maybeSingle();
        if(!active)return;
        if(loadError)throw loadError;
        const local=readLocal(userId),hasPending=localStorage.getItem(pendingKey(userId))==='1';
        const remote=normalizeEnglishStudy(data?.state??emptyEnglishStudy);
        if(hasPending&&data?.state&&JSON.stringify(local)!==JSON.stringify(remote)){
          loadedAt.current=data.updated_at;loadedFor.current=null;setState(local);setStatus('error');setError('Há progresso diferente neste aparelho e na conta. O progresso local foi preservado; escolha qual versão manter.');setStatusForUser(userId);return;
        }
        const next=data?.state?remote:local;setState(next);loadedAt.current=data?.updated_at??null;loadedFor.current=userId;setStatus('saved');setStatusForUser(userId);
        try{localStorage.setItem(localKey(userId),JSON.stringify(next));localStorage.removeItem(pendingKey(userId));}catch{/* Cloud copy remains available. */}
      }catch{if(active){setStatus('error');setError('Não foi possível carregar seu progresso de inglês.');setStatusForUser(userId);}}
    })();
    return()=>{active=false;};
  },[userId]);

  useEffect(()=>{
    const client=supabase;
    if(!userId||!client||loadedFor.current!==userId)return;
    const timer=window.setTimeout(()=>{
      setStatus('saving');setError('');
      const queuedSave=saveQueue.current.catch(()=>{}).then(async()=>{
        try{
          if(loadedFor.current!==userId)return;
          const nextTimestamp=new Date().toISOString();
          const payload={schema_version:1,state:state as unknown as import('../../lib/database.types').Json,updated_at:nextTimestamp};
          const result=loadedAt.current
            ?await client.from('english_study').update(payload).eq('user_id',userId).eq('updated_at',loadedAt.current).select('updated_at').maybeSingle()
            :await client.from('english_study').insert({user_id:userId,...payload}).select('updated_at').maybeSingle();
          if(loadedFor.current!==userId)return;
          if(result.error)throw result.error;
          if(!result.data)throw new Error('Seu progresso foi alterado em outro aparelho. Recarregue antes de salvar novamente.');
          loadedAt.current=result.data.updated_at;
          try{localStorage.removeItem(pendingKey(userId));}catch{/* A later retry still has the local study. */}
          setStatus('saved');setError('');setStatusForUser(userId);
        }catch(reason){if(loadedFor.current===userId){setStatus('error');setError(reason instanceof Error&&reason.message.includes('outro aparelho')?reason.message:'Seu progresso ficou neste aparelho, mas não sincronizou. Tente novamente.');setStatusForUser(userId);}}
      });
      saveQueue.current=queuedSave;
    },500);
    return()=>window.clearTimeout(timer);
  },[userId,state,statusForUser]);

  const retry=useCallback(()=>{
    const client=supabase;
    if(!userId||!client)return;
    loadedFor.current=null;setStatus('loading');setError('');
    void (async()=>{
      try{
        const {data,error:loadError}=await client.from('english_study').select('state,updated_at').eq('user_id',userId).maybeSingle();
        if(loadError)throw loadError;
        const local=readLocal(userId),hasPending=localStorage.getItem(pendingKey(userId))==='1';
        const remote=normalizeEnglishStudy(data?.state??emptyEnglishStudy);
        if(hasPending&&data?.state&&JSON.stringify(local)!==JSON.stringify(remote)){
          loadedAt.current=data.updated_at;loadedFor.current=null;setState(local);setStatus('error');setError('Há progresso diferente neste aparelho e na conta. O progresso local foi preservado; escolha qual versão manter.');setStatusForUser(userId);return;
        }
        const next=data?.state?remote:local;setState(next);loadedAt.current=data?.updated_at??null;loadedFor.current=userId;setStatus('saved');setError('');setStatusForUser(userId);
        try{localStorage.setItem(localKey(userId),JSON.stringify(next));localStorage.removeItem(pendingKey(userId));}catch{/* Cloud copy remains available. */}
      }catch{setStatus('error');setError('Não foi possível carregar seu progresso de inglês.');setStatusForUser(userId);}
    })();
  },[userId]);

  const resolveConflict=useCallback(async(choice:'local'|'account')=>{
    const client=supabase;if(!userId||!client)return;
    const local=readLocal(userId);setStatus('saving');setError('');
    try{
      const {data,error:readError}=await client.from('english_study').select('state,updated_at').eq('user_id',userId).maybeSingle();
      if(readError)throw readError;
      if(choice==='local'){
        const payload={schema_version:1,state:local as unknown as import('../../lib/database.types').Json,updated_at:new Date().toISOString()};
        const write=data?.updated_at
          ?await client.from('english_study').update(payload).eq('user_id',userId).eq('updated_at',data.updated_at).select('updated_at').maybeSingle()
          :await client.from('english_study').insert({user_id:userId,...payload}).select('updated_at').maybeSingle();
        if(write.error)throw write.error;
        if(!write.data)throw new Error('A conta mudou durante a sincronização. Atualize e compare novamente.');
        loadedAt.current=write.data.updated_at;
      }else loadedAt.current=data?.updated_at??null;
      const next=choice==='local'?local:normalizeEnglishStudy(data?.state??emptyEnglishStudy);
      if(choice==='account')setState(next);
      else{try{localStorage.setItem(localKey(userId),JSON.stringify(local));}catch{/* The account copy has been updated. */}}
      loadedFor.current=userId;
      try{localStorage.setItem(localKey(userId),JSON.stringify(next));localStorage.removeItem(pendingKey(userId));}catch{/* Cloud copy remains available. */}
      setStatus('saved');setError('');setStatusForUser(userId);
    }catch(reason){setStatus('error');setError(reason instanceof Error?reason.message:'Não foi possível resolver a sincronização.');setStatusForUser(userId);}
  },[userId]);

  return {state:userId&&statusForUser!==userId?readLocal(userId):state,update,status:!userId?'saved':!supabase?'error':statusForUser!==userId?'loading':status,error:userId&&!supabase?'A conexão com sua conta não está disponível.':statusForUser===userId?error:'',retry,resolveConflict};
}
