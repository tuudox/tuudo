import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { emptyEnglishStudy, normalizeEnglishStudy, type EnglishStudy } from './english-data';

const localKey=(userId?:string)=>userId?`tuudo.english.study.v1.${userId}`:'tuudo.demo.english.study.v1';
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
  const update=useCallback((next:EnglishStudy)=>{
    const clean=normalizeEnglishStudy(next);setState(clean);
    try{localStorage.setItem(localKey(userId),JSON.stringify(clean));}
    catch{setError('Não foi possível guardar o progresso neste aparelho.');setStatus('error');}
  },[userId]);

  useEffect(()=>{
    if(!userId){loadedFor.current=null;setState(readLocal());setStatus('saved');setStatusForUser(null);return;}
    const client=supabase;
    if(!client){setStatus('error');setError('A conexão com sua conta não está disponível.');setStatusForUser(userId);return;}
    let active=true;loadedFor.current=null;setStatus('loading');setError('');
    void (async()=>{
      try{
        const {data,error:loadError}=await client.from('english_study').select('state').eq('user_id',userId).maybeSingle();
        if(!active)return;
        if(loadError)throw loadError;
        const next=normalizeEnglishStudy(data?.state??readLocal(userId));setState(next);loadedFor.current=userId;setStatus('saved');setStatusForUser(userId);
        try{localStorage.setItem(localKey(userId),JSON.stringify(next));}catch{/* Cloud copy remains available. */}
      }catch{if(active){setStatus('error');setError('Não foi possível carregar seu progresso de inglês.');setStatusForUser(userId);}}
    })();
    return()=>{active=false;};
  },[userId]);

  useEffect(()=>{
    const client=supabase;
    if(!userId||!client||loadedFor.current!==userId)return;
    const timer=window.setTimeout(()=>{
      setStatus('saving');setError('');
      void (async()=>{
        try{
          const {error:saveError}=await client.from('english_study').upsert({user_id:userId,schema_version:1,state:state as unknown as import('../../lib/database.types').Json},{onConflict:'user_id'});
          if(loadedFor.current!==userId)return;
          if(saveError)throw saveError;
          setStatus('saved');setError('');setStatusForUser(userId);
        }catch{if(loadedFor.current===userId){setStatus('error');setError('Seu progresso ficou neste aparelho, mas não sincronizou. Tente novamente.');setStatusForUser(userId);}}
      })();
    },500);
    return()=>window.clearTimeout(timer);
  },[userId,state,statusForUser]);

  const retry=useCallback(()=>{
    const client=supabase;
    if(!userId||!client)return;
    loadedFor.current=null;setStatus('loading');setError('');
    void (async()=>{
      try{
        const {data,error:loadError}=await client.from('english_study').select('state').eq('user_id',userId).maybeSingle();
        if(loadError)throw loadError;
        const next=normalizeEnglishStudy(data?.state??readLocal(userId));setState(next);loadedFor.current=userId;setStatus('saved');setError('');setStatusForUser(userId);
      }catch{setStatus('error');setError('Não foi possível carregar seu progresso de inglês.');setStatusForUser(userId);}
    })();
  },[userId]);

  return {state:userId&&statusForUser!==userId?readLocal(userId):state,update,status:!userId?'saved':statusForUser!==userId?'loading':status,error:statusForUser===userId?error:'',retry};
}
