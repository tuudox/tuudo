import {useState} from 'react';
import {supabase} from '../../lib/supabase';
import type {TrainingPlan} from './workout-plan';
export function WorkoutNotifications({plan,userId,onSave}:{plan:TrainingPlan;userId?:string;onSave:(plan:TrainingPlan)=>Promise<void>}){
  const [error,setError]=useState(''),[saving,setSaving]=useState(false);
  async function toggle(){setSaving(true);setError('');try{
    if(!userId||!supabase)throw new Error('Entre na sua conta para receber avisos de descanso.');
    if(plan.workoutReminders){await onSave({...plan,workoutReminders:false});return;}
    if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window))throw new Error('No iPhone, abra o TUUDO instalado na Tela de Início e confira se o iOS permite notificações.');
    const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Permita notificações nos ajustes do iPhone para ativar os avisos.');
    const registration=await navigator.serviceWorker.ready;
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription){const response=await supabase.functions.invoke('push-subscriptions',{body:{action:'public-key'}});if(response.error||typeof response.data?.publicKey!=='string')throw new Error('O serviço de notificações ainda não está disponível.');const base64=response.data.publicKey.replace(/-/g,'+').replace(/_/g,'/');const bytes=Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length/4)*4,'=')),character=>character.charCodeAt(0));subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});}
    const saved=await supabase.functions.invoke('push-subscriptions',{body:{action:'subscribe',subscription:subscription.toJSON()}});if(saved.error)throw new Error('Não foi possível registrar este aparelho.');
    await onSave({...plan,workoutReminders:true});
  }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível ativar os avisos.');}finally{setSaving(false);}}
  return <section className="panel workout-targets"><h3>Avisos de descanso</h3><p>Receba um aviso quando o descanso terminar. Requer internet, conta conectada e permissão de notificações no app instalado. A entrega pode atrasar conforme a rede e os ajustes do iPhone.</p><button className="capture" disabled={saving} onClick={()=>void toggle()}>{saving?'Configurando…':plan.workoutReminders?'Desativar avisos de treino':'Ativar avisos de treino'}</button><p>O Tuudo não reproduz áudio nem controla sua música. Os avisos de treino são solicitados sem som; confirme os ajustes do iPhone e teste com seus fones.</p>{error&&<p role="alert" className="workout-error">{error}</p>}</section>;
}
