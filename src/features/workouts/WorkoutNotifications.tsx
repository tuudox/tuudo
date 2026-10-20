import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import type {TrainingPlan} from './workout-plan';
export function WorkoutNotifications({plan,userId,onSave}:{plan:TrainingPlan;userId?:string;onSave:(plan:TrainingPlan)=>Promise<void>}){
  const [error,setError]=useState(''),[saving,setSaving]=useState(false);
  const [deviceEnabled,setDeviceEnabled]=useState(false);
  useEffect(()=>{let current=true;if('serviceWorker' in navigator&&'Notification' in window&&Notification.permission==='granted')void navigator.serviceWorker.getRegistration().then(registration=>registration?.pushManager.getSubscription()).then(subscription=>{if(current)setDeviceEnabled(!!subscription);}).catch(()=>{});return()=>{current=false;};},[]);
  async function toggle(){setSaving(true);setError('');try{
    if(!userId||!supabase)throw new Error('Entre na sua conta para receber avisos de descanso.');
    if(plan.workoutReminders&&deviceEnabled){await onSave({...plan,workoutReminders:false});return;}
    if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window))throw new Error('No iPhone, abra o TUUDO instalado na Tela de Início e confira se o iOS permite notificações.');
    const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Permita notificações nos ajustes do iPhone para ativar os avisos.');
    const registration=await navigator.serviceWorker.ready;
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription){const response=await supabase.functions.invoke('push-subscriptions',{body:{action:'public-key'}});if(response.error||typeof response.data?.publicKey!=='string')throw new Error('O serviço de notificações ainda não está disponível.');const base64=response.data.publicKey.replace(/-/g,'+').replace(/_/g,'/');const bytes=Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length/4)*4,'=')),character=>character.charCodeAt(0));subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});}
    const saved=await supabase.functions.invoke('push-subscriptions',{body:{action:'subscribe',subscription:subscription.toJSON()}});if(saved.error)throw new Error('Não foi possível registrar este aparelho.');
    await onSave({...plan,workoutReminders:true});
    setDeviceEnabled(true);
  }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível ativar os avisos.');}finally{setSaving(false);}}
  return <section id="workout-notifications" className="panel workout-notifications" aria-label="Avisos de descanso"><div><h3>Avisos de descanso</h3><p>{plan.workoutReminders&&deviceEnabled?'Ativados neste aparelho.':'Ative para saber quando voltar à próxima série, mesmo fora do Tuudo.'}</p></div><button className="capture" disabled={saving} onClick={()=>void toggle()}>{saving?'Configurando…':plan.workoutReminders&&deviceEnabled?'Desativar avisos de treino':'Ativar avisos de treino'}</button><details><summary>Permissões no iPhone e música</summary><p>Abra pelo ícone da Tela de Início, entre na conta e toque em Ativar. O iPhone só mostra o pedido de permissão após esse toque. Se já negou, confira Ajustes → Notificações → Tuudo. Requer internet; a entrega pode atrasar.</p><p>O Tuudo não reproduz áudio nem controla sua música. Os avisos de treino são solicitados sem som; confirme os ajustes do iPhone e teste com seus fones.</p></details>{error&&<p role="alert" className="workout-error">{error}</p>}</section>;
}
