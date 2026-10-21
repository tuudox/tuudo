import {useState} from 'react';
import {Bell} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import type {TrainingPlan} from './workout-plan';

export function WorkoutNotifications({plan,userId,onSave}:{plan?:TrainingPlan;userId?:string;onSave:(plan:TrainingPlan)=>Promise<void>}){
  const [error,setError]=useState(''),[saving,setSaving]=useState(false);
  async function toggle(enabled:boolean){
    if(!plan||!userId||!supabase)return;
    setSaving(true);setError('');
    try{
      if(enabled){
        if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window))throw new Error('Use o TUUDO instalado na Tela de Início para ativar notificações.');
        const permission=await Notification.requestPermission();
        if(permission!=='granted')throw new Error('Permita notificações nos ajustes do iPhone para ativar os lembretes.');
        const registration=await navigator.serviceWorker.ready;
        let subscription=await registration.pushManager.getSubscription();
        if(!subscription){
          const response=await supabase.functions.invoke('push-subscriptions',{body:{action:'public-key'}});
          if(response.error||typeof response.data?.publicKey!=='string')throw new Error('O serviço de notificações ainda não está disponível.');
          const base64=response.data.publicKey.replace(/-/g,'+').replace(/_/g,'/');
          const bytes=Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length/4)*4,'=')),character=>character.charCodeAt(0));
          subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
        }
        const saved=await supabase.functions.invoke('push-subscriptions',{body:{action:'subscribe',subscription:subscription.toJSON()}});
        if(saved.error)throw new Error('Não foi possível registrar este aparelho.');
        await onSave({...plan,workoutReminders:true});
      }else{
        await onSave({...plan,workoutReminders:false});
        if('serviceWorker' in navigator&&'PushManager' in window){
          const agendaResult=await supabase.from('agenda_events').select('id').eq('user_id',userId).not('reminder_minutes','is',null).gt('starts_at',new Date().toISOString()).limit(1);
          if(!agendaResult.error&&!agendaResult.data?.length){
            const registration=await navigator.serviceWorker.getRegistration();
            const subscription=await registration?.pushManager.getSubscription();
            if(subscription){
              await supabase.functions.invoke('push-subscriptions',{body:{action:'unsubscribe',endpoint:subscription.endpoint}});
              await subscription.unsubscribe();
            }
          }
        }
      }
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível atualizar o lembrete.');}
    finally{setSaving(false);}
  }

  const disabled=saving||!plan||!userId||!supabase;
  return <div className="wm-setting-reminder" aria-busy={saving}>
    <Bell size={18}/>
    <span className="wm-setting-reminder-copy"><strong>Lembretes e notificações de treino</strong>{!plan?<small>Crie uma ficha para ativar os lembretes.</small>:!userId?<small>Entre na conta para sincronizar seus lembretes.</small>:null}</span>
    <label className="wm-switch" aria-label="Lembretes e notificações de treino">
      <input type="checkbox" role="switch" checked={Boolean(plan?.workoutReminders)} disabled={disabled} onChange={event=>void toggle(event.target.checked)}/>
      <span aria-hidden="true"/>
    </label>
    {error&&<p role="alert" className="workout-error wm-setting-reminder-error">{error}</p>}
  </div>;
}
