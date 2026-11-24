import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import type {Database} from '../../lib/database.types';

export type AgendaEvent=Pick<Database['public']['Tables']['agenda_events']['Row'],'id'|'title'|'notes'|'starts_at'|'duration_minutes'|'reminder_minutes'>;
export type AgendaEventDraft=Pick<AgendaEvent,'title'|'notes'|'starts_at'|'duration_minutes'|'reminder_minutes'>;
const demoKey='tuudo.demo.agenda-events.v1';
function readDemo():AgendaEvent[]{try{const data=JSON.parse(localStorage.getItem(demoKey)||'[]');return Array.isArray(data)?data:[]}catch{return [];}}
export function useAgendaEvents(userId?:string){
  const [events,setEvents]=useState<AgendaEvent[]>(()=>userId?[]:readDemo());
  const [loading,setLoading]=useState(Boolean(userId&&supabase));
  const [error,setError]=useState(userId&&!supabase?'A conexão com sua conta não está disponível.':'');
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!userId)return;
    if(!supabase)return;
    let active=true;
    const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),8000);
    void Promise.resolve(supabase.from('agenda_events').select('id,title,notes,starts_at,duration_minutes,reminder_minutes').eq('user_id',userId).order('starts_at').abortSignal(controller.signal)).then(({data,error:loadError})=>{
      if(!active)return;
      if(loadError)setError('Não foi possível carregar seus compromissos. Tente novamente.');
      else setEvents(data||[]);
    }).catch(()=>{if(active)setError('A conexão demorou para responder. Seus compromissos continuam na conta; tente novamente.');}).finally(()=>{window.clearTimeout(timeout);if(active)setLoading(false);});
    return()=>{active=false;window.clearTimeout(timeout);controller.abort();};
  },[userId,revision]);
  async function save(draft:AgendaEventDraft,id?:string){
    setBusy(true);setError('');
    try{
      const title=draft.title.trim(),notes=draft.notes.trim();
      if(!title||title.length>120||notes.length>500||!Number.isFinite(Date.parse(draft.starts_at))||!Number.isInteger(draft.duration_minutes)||draft.duration_minutes<5||draft.duration_minutes>1440||draft.reminder_minutes!==null&&![0,5,15,30,60].includes(draft.reminder_minutes))throw new Error('Confira o título, horário, duração e lembrete.');
      if(userId){
        if(!supabase)throw new Error('A conexão com sua conta não está disponível.');
        const query=id?supabase.from('agenda_events').update({title,notes,starts_at:new Date(draft.starts_at).toISOString(),duration_minutes:draft.duration_minutes,reminder_minutes:draft.reminder_minutes}).eq('id',id).eq('user_id',userId):supabase.from('agenda_events').insert({user_id:userId,title,notes,starts_at:new Date(draft.starts_at).toISOString(),duration_minutes:draft.duration_minutes,reminder_minutes:draft.reminder_minutes});
        const {data,error:saveError}=await query.abortSignal(AbortSignal.timeout(8000)).select('id,title,notes,starts_at,duration_minutes,reminder_minutes').single();
        if(saveError||!data)throw saveError||new Error('Não foi possível salvar.');
        setEvents(current=>id?current.map(item=>item.id===id?data:item).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)):[...current,data].sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)));
      }else{
        const item:AgendaEvent={...draft,id:id||crypto.randomUUID(),title,notes,starts_at:new Date(draft.starts_at).toISOString()};
        const next=id?events.map(current=>current.id===id?item:current):[...events,item];
        next.sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));localStorage.setItem(demoKey,JSON.stringify(next));setEvents(next);
      }
      return true;
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar o compromisso.');return false;}
    finally{setBusy(false);}
  }
  async function remove(id:string){
    setBusy(true);setError('');
    try{
      if(userId){if(!supabase)throw new Error('A conexão com sua conta não está disponível.');const {error:deleteError}=await supabase.from('agenda_events').delete().eq('id',id).eq('user_id',userId).abortSignal(AbortSignal.timeout(8000));if(deleteError)throw deleteError;}
      const next=events.filter(item=>item.id!==id);if(!userId)localStorage.setItem(demoKey,JSON.stringify(next));setEvents(next);return true;
    }catch{setError('Não foi possível excluir este compromisso. Tente novamente.');return false;}
    finally{setBusy(false);}
  }
  return {events,loading,busy,error,save,remove,retry:()=>{if(!supabase){setError('A conexão com sua conta não está disponível.');return;}setError('');setLoading(true);setRevision(value=>value+1);}};
}
