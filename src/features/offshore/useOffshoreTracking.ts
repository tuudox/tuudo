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
  const loadedFor = useRef<string | null>(userId || null);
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
      setState(readDemo()); setStatus('saved'); setError('');
      return;
    }
    const client = supabase;
    if (!client) { setStatus('error'); setError('A conexão com sua conta não está disponível.'); return; }
    let active = true;
    loadedFor.current = null; setStatus('loading'); setError('');
    void Promise.resolve(client.from('offshore_tracking').select('state').eq('user_id', userId).maybeSingle()).then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); return; }
      setState(normalizeOffshoreTracking(data?.state));
      loadedFor.current = userId;
      setStatus('saved');
    }).catch(() => { if (active) { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); } });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    const client = supabase;
    if (!userId || !client || loadedFor.current !== userId) return;
    const timer = window.setTimeout(() => {
      setStatus('saving'); setError('');
      void Promise.resolve(client.from('offshore_tracking').upsert({ user_id: userId, schema_version: 1, state: state as unknown as import('../../lib/database.types').Json }, { onConflict: 'user_id' }))
        .then(({ error: saveError }) => {
          if (loadedFor.current !== userId) return;
          if (saveError) { setStatus('error'); setError('Não foi possível salvar seus embarques. Tente novamente.'); }
          else setStatus('saved');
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
    void Promise.resolve(client.from('offshore_tracking').select('state').eq('user_id', userId).maybeSingle()).then(({ data, error: loadError }) => {
      if (loadError) { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); return; }
      setState(normalizeOffshoreTracking(data?.state)); loadedFor.current = userId; setStatus('saved');
    }).catch(() => { setStatus('error'); setError('Não foi possível carregar seus embarques. Tente novamente.'); });
  }, [userId]);

  return { state, update, status, error, retry };
}
