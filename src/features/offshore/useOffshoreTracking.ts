import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { emptyOffshoreTracking, normalizeOffshoreTracking, type OffshoreTracking } from './offshore-data';

const demoKey = 'tuudo.demo.offshore-tracking.v1';
function readDemo(): OffshoreTracking {
  try { return normalizeOffshoreTracking(JSON.parse(localStorage.getItem(demoKey) || 'null')); }
  catch { return structuredClone(emptyOffshoreTracking); }
}

export function useOffshoreTracking(userId?: string) {
  const [state, setState] = useState<OffshoreTracking>(() => userId ? structuredClone(emptyOffshoreTracking) : readDemo());
  const [status, setStatus] = useState<'loading' | 'saving' | 'saved' | 'error'>(() => userId ? 'loading' : 'saved');
  const [error, setError] = useState('');
  const [conflictVersions,setConflictVersions]=useState<{local:OffshoreTracking;remote:OffshoreTracking;version:number}|null>(null);
  const [statusForUser, setStatusForUser] = useState<string | null>(userId || null);
  const activeUser=useRef<string|null>(userId||null);
  useEffect(()=>{activeUser.current=userId||null;},[userId]);
  const loadedFor = useRef<string | null>(userId || null);
  const version = useRef(0);
  const exists = useRef(false);
  const update = useCallback((next: OffshoreTracking) => {
    const normalized = normalizeOffshoreTracking(next);
    setState(normalized);
    if (!userId) {
      try { localStorage.setItem(demoKey, JSON.stringify(normalized)); }
      catch { setError('Não foi possível guardar estes dados neste dispositivo.'); setStatus('error'); }
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      loadedFor.current = null;
      return;
    }
    const client = supabase;
    if (!client) return;
    let active = true;
    loadedFor.current = null;
    void Promise.resolve(client.from('offshore_tracking').select('state,version').eq('user_id', userId).maybeSingle()).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); setStatusForUser(userId); return; }
      setState(normalizeOffshoreTracking(data?.state));
      version.current = data?.version ?? 0;
      exists.current = Boolean(data);
      loadedFor.current = userId;
      setStatus('saved');
      setStatusForUser(userId);
    }).catch(() => { if (active) { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); setStatusForUser(userId); } });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    const client = supabase;
    if (!userId || !client || loadedFor.current !== userId) return;
    const timer = window.setTimeout(() => {
      setStatus('saving'); setError('');
      const write = exists.current
        ? client.from('offshore_tracking').update({ schema_version: 1, state: state as unknown as import('../../lib/database.types').Json }).eq('user_id', userId).eq('version', version.current).select('version').maybeSingle()
        : client.from('offshore_tracking').insert({ user_id: userId, schema_version: 1, state: state as unknown as import('../../lib/database.types').Json }).select('version').single();
      void Promise.resolve(write)
        .then(({ data, error: saveError }) => {
          if (loadedFor.current !== userId) return;
          if (saveError?.code === '23505' || (!saveError && !data)) {
            loadedFor.current = null; setStatus('error'); setError('Seus embarques foram alterados em outro aparelho. Compare as versões antes de escolher qual manter.');
            void Promise.resolve(client.from('offshore_tracking').select('state,version').eq('user_id',userId).maybeSingle()).then(({data:remote,error:remoteError})=>{if(!remoteError&&remote&&loadedFor.current===null&&activeUser.current===userId)setConflictVersions({local:structuredClone(state),remote:normalizeOffshoreTracking(remote.state),version:remote.version});});
          }
          else if (saveError) { setStatus('error'); setError('Não foi possível salvar seus embarques. Tente novamente.'); }
          else { exists.current = true; version.current = data!.version; setStatus('saved'); }
        }).catch(() => { if (loadedFor.current === userId) { setStatus('error'); setError('Não foi possível salvar seus embarques. Tente novamente.'); } });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [userId, state]);

  const retry = useCallback(() => {
    if (!userId) return;
    const client = supabase;
    if (!client) { setStatus('error'); setError('A conexão com sua conta não está disponível.'); return; }
    loadedFor.current = null;
    setStatus('loading'); setError('');
    void Promise.resolve(client.from('offshore_tracking').select('state,version').eq('user_id', userId).maybeSingle()).then(({ data, error: loadError }) => {
      if (loadError) { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); setStatusForUser(userId); return; }
      setState(normalizeOffshoreTracking(data?.state)); version.current = data?.version ?? 0; exists.current = Boolean(data); loadedFor.current = userId; setStatus('saved'); setStatusForUser(userId);
    }).catch(() => { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); setStatusForUser(userId); });
  }, [userId]);

  const resolveConflict=useCallback((choice:'local'|'remote')=>{
    if(!userId||!conflictVersions)return;
    version.current=conflictVersions.version;exists.current=true;loadedFor.current=userId;
    setState(structuredClone(choice==='local'?conflictVersions.local:conflictVersions.remote));setConflictVersions(null);setStatus('saved');setError('');
  },[userId,conflictVersions]);

  const currentStatus = !userId ? 'saved' : !supabase ? 'error' : statusForUser !== userId ? 'loading' : status;
  const currentError = !userId ? '' : !supabase ? 'A conexão com sua conta não está disponível.' : statusForUser !== userId ? '' : error;
  const currentConflictVersions=userId&&statusForUser===userId?conflictVersions:null;
  return { state: userId ? state : readDemo(), update, status: currentStatus, error: currentError, retry, conflictVersions:currentConflictVersions, resolveConflict };
}
