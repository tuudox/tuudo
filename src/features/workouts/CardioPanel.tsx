import { useWorkoutClock } from './use-workout-clock';
import { HeartPulse } from 'lucide-react';
import { CardioImport } from './CardioImport';
import { CardioTimer } from './CardioTimer';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cardioModes, validateCardio, type CardioEntry } from './cardio';
import type { CardioSettings, TrainingPlan } from './workout-plan';
import { recentWorkoutRange, workoutDate } from './workout-analysis';

export function CardioPanel({plan,onSave,scope}:{plan:TrainingPlan;scope:string;onSave:(plan:TrainingPlan)=>Promise<void>}){
  const now=useWorkoutClock();
  const [open,setOpen]=useState(true),[saving,setSaving]=useState(false);
  const [editing,setEditing]=useState<CardioEntry|null>(null),[error,setError]=useState('');
  const [timerMinutes,setTimerMinutes]=useState<number|undefined>();
  const [suggestedMode,setSuggestedMode]=useState<CardioEntry['mode']|undefined>();
  const [goalEditor,setGoalEditor]=useState(false);
  const formRef=useRef<HTMLFormElement>(null);
  const decimalInput=(value:number|undefined)=>value===undefined?'':String(value).replace('.',',');
  const decimalValue=(value:FormDataEntryValue|null,label:string,optional=false)=>{
    const raw=String(value??'').trim();if(!raw&&optional)return undefined;
    if(!/^\d+(?:[.,]\d+)?$/.test(raw))throw new Error(`Informe ${label} usando apenas vírgula ou ponto como separador decimal.`);
    const parsed=Number(raw.replace(',','.'));if(!Number.isFinite(parsed))throw new Error(`Confira ${label}.`);return parsed;
  };
  const displayNumber=(value:number,maximumFractionDigits=2)=>value.toLocaleString('pt-BR',{maximumFractionDigits});
  useEffect(()=>{
    if(!open)return;
    const frame=requestAnimationFrame(()=>{
      formRef.current?.scrollIntoView({behavior:'smooth',block:'center'});
      formRef.current?.querySelector<HTMLElement>('input,select')?.focus({preventScroll:true});
    });
    return()=>cancelAnimationFrame(frame);
  },[open,editing?.id,timerMinutes,suggestedMode]);
  const range=recentWorkoutRange(30);
  const entries=(plan.cardio||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  const recent=entries.filter(item=>item.date>=range.start&&item.date<=range.end);
  const settings=plan.cardioSettings||{weeklyDaysTarget:3,weeklyMinutesTarget:90};
  const currentDate=new Date(now),monday=new Date(currentDate.getFullYear(),currentDate.getMonth(),currentDate.getDate());monday.setDate(monday.getDate()-((monday.getDay()+6)%7));
  const weekStart=workoutDate(monday.getTime()),today=workoutDate(currentDate.getTime());
  const weekly=entries.filter(item=>item.date>=weekStart&&item.date<=today);
  const weeklyDays=new Set(weekly.map(item=>item.date)).size;
  const weeklyMinutes=weekly.reduce((total,item)=>total+item.minutes,0);
  const suggestions: {mode:CardioEntry['mode'];minutes:number;hint:string}[]=[
    {mode:'Caminhada',minutes:25,hint:'Ritmo confortável'},
    {mode:'Bicicleta',minutes:20,hint:'Pedalada moderada'},
    {mode:'Esteira',minutes:20,hint:'Caminhada ou corrida'},
    {mode:'Escada',minutes:15,hint:'Suba no seu ritmo'},
    {mode:'Elíptico',minutes:20,hint:'Baixo impacto'},
  ];
  async function saveGoals(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const data=new FormData(event.currentTarget);setSaving(true);setError('');
    try{const cardioSettings:CardioSettings={weeklyDaysTarget:Number(data.get('daysTarget')),weeklyMinutesTarget:Number(data.get('minutesTarget'))};await onSave({...plan,cardioSettings});setGoalEditor(false);}
    catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar suas metas de cardio.');}
    finally{setSaving(false);}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const data=new FormData(event.currentTarget);setSaving(true);setError('');
    try{const entry:CardioEntry={id:editing?.id||crypto.randomUUID(),importKey:editing?.importKey,date:String(data.get('date')),mode:String(data.get('mode')) as CardioEntry['mode'],minutes:decimalValue(data.get('minutes'),'a duração')!,intensity:String(data.get('intensity')) as CardioEntry['intensity'],distanceKm:decimalValue(data.get('distance'),'a distância',true),speedKmh:decimalValue(data.get('speed'),'a velocidade',true),inclinePercent:decimalValue(data.get('incline'),'a inclinação',true),heartRate:decimalValue(data.get('heartRate'),'a frequência cardíaca',true),placement:String(data.get('placement')) as CardioEntry['placement'],workoutTitle:editing?.workoutTitle};const cardio=editing?entries.map(item=>item.id===editing.id?entry:item):[...entries,entry];validateCardio(cardio);await onSave({...plan,cardio});setOpen(false);setEditing(null);}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar o cardio.');}finally{setSaving(false);}
  }
  return <section className="panel workout-targets cardio-dashboard" aria-labelledby="cardio-title"><header className="cardio-dashboard-heading"><div><span className="eyebrow">ATIVIDADE DIÁRIA</span><h2 id="cardio-title">Cardio no seu ritmo</h2><p>Escolha uma atividade e registre mesmo nos dias sem musculação. Cada dia ativo conta para sua frequência semanal.</p></div><span className="cardio-dashboard-icon" aria-hidden="true">♥</span></header>
    <section className="cardio-weekly-goal" aria-label="Meta semanal de cardio"><div className="cardio-weekly-goal-heading"><div><strong>Meta desta semana</strong><span>{weeklyDays>=settings.weeklyDaysTarget&&weeklyMinutes>=settings.weeklyMinutesTarget?'Meta semanal alcançada. Continue no seu ritmo.':`${weeklyDays} de ${settings.weeklyDaysTarget} dias ativos · ${weeklyMinutes} de ${settings.weeklyMinutesTarget} minutos`}</span></div><button type="button" className="capture" disabled={saving||goalEditor} onClick={()=>setGoalEditor(true)}>Ajustar metas</button></div><div className="cardio-goal-row"><label>Dias ativos <progress max={settings.weeklyDaysTarget} value={Math.min(weeklyDays,settings.weeklyDaysTarget)} aria-label={`${Math.min(weeklyDays,settings.weeklyDaysTarget)} de ${settings.weeklyDaysTarget} dias ativos`}/></label><label>Minutos <progress max={settings.weeklyMinutesTarget} value={Math.min(weeklyMinutes,settings.weeklyMinutesTarget)} aria-label={`${Math.min(weeklyMinutes,settings.weeklyMinutesTarget)} de ${settings.weeklyMinutesTarget} minutos`}/></label></div>
      {goalEditor&&<form className="cardio-goal-form" onSubmit={saveGoals}><label>Dias de cardio por semana<input name="daysTarget" type="number" min={1} max={7} step={1} required defaultValue={settings.weeklyDaysTarget}/></label><label>Minutos de cardio por semana<input name="minutesTarget" type="number" min={1} max={2000} step={1} required defaultValue={settings.weeklyMinutesTarget}/></label><div><button className="primary" type="submit" disabled={saving}>{saving?'Salvando…':'Salvar metas'}</button><button className="capture" type="button" disabled={saving} onClick={()=>setGoalEditor(false)}>Cancelar</button></div></form>}
    </section>
    <section className="cardio-suggestions" aria-labelledby="cardio-suggestions-title"><div><h3 id="cardio-suggestions-title">Sugestões para hoje</h3><p>Alterne as atividades para encontrar o que combina com você.</p></div><div className="cardio-suggestion-list">{suggestions.map(item=><button type="button" key={item.mode} onClick={()=>{setEditing(null);setTimerMinutes(item.minutes);setSuggestedMode(item.mode);setOpen(true);setError('');}}><span className="cardio-suggestion-icon"><HeartPulse size={18}/></span><span><strong>{item.mode}</strong><small>{item.minutes} min · {item.hint}</small></span><span className="cardio-suggestion-arrow" aria-hidden="true">+</span></button>)}</div></section>
    <div className="cardio-recent-summary"><strong>Últimos 30 dias</strong><span>{recent.length} sessões</span><span>{recent.reduce((sum,item)=>sum+item.minutes,0).toLocaleString('pt-BR')} min</span><span>{recent.reduce((sum,item)=>sum+(item.distanceKm||0),0).toLocaleString('pt-BR',{maximumFractionDigits:2})} km informados</span></div>
    <CardioImport plan={plan} onSave={onSave}/><CardioTimer scope={scope} onComplete={minutes=>{setTimerMinutes(minutes);setEditing(null);setOpen(true);}}/>
    {!open?<button className="primary cardio-log-button" onClick={()=>{setEditing(null);setSuggestedMode(undefined);setTimerMinutes(undefined);setOpen(true);setError('');}}>Registrar cardio</button>:<form ref={formRef} key={editing?.id||`new-${timerMinutes??''}-${suggestedMode??''}`} onSubmit={submit}><fieldset disabled={saving}><legend>{editing?'Editar cardio':'Nova sessão de cardio'}</legend><label>Data do cardio<input name="date" type="date" required max={workoutDate(now)} defaultValue={editing?.date||workoutDate(now)}/></label><label>Modalidade<select name="mode" defaultValue={editing?.mode||suggestedMode||cardioModes[0]}>{cardioModes.map(mode=><option key={mode}>{mode}</option>)}</select></label><label>Duração (minutos)<input name="minutes" type="text" inputMode="decimal" maxLength={12} required placeholder="Ex.: 25,5" defaultValue={decimalInput(editing?.minutes??timerMinutes)}/></label><label>Intensidade<select name="intensity" defaultValue={editing?.intensity||'Moderada'}>{['Leve','Moderada','Intensa'].map(value=><option key={value}>{value}</option>)}</select></label><label>Distância (km, opcional)<input name="distance" type="text" inputMode="decimal" maxLength={12} placeholder="Ex.: 3,25" defaultValue={decimalInput(editing?.distanceKm)}/></label><details><summary>Mais detalhes (opcional)</summary><label>Velocidade média (km/h)<input name="speed" type="text" inputMode="decimal" maxLength={12} placeholder="Ex.: 8,5" defaultValue={decimalInput(editing?.speedKmh)}/></label><label>Inclinação (%)<input name="incline" type="text" inputMode="decimal" maxLength={12} placeholder="Ex.: 2,5" defaultValue={decimalInput(editing?.inclinePercent)}/></label><label>Frequência cardíaca média (bpm)<input name="heartRate" type="number" inputMode="numeric" min={30} max={250} step={1} defaultValue={editing?.heartRate}/></label></details><label>Momento do cardio<select name="placement" defaultValue={editing?.placement||'independent'}><option value="independent">Sessão independente</option><option value="before">Antes da musculação</option><option value="after">Depois da musculação</option></select></label><p>Use vírgula ou ponto nos valores decimais; o TUUDO salva e exibe no padrão brasileiro.</p><div><button className="primary" type="submit">{saving?'Salvando…':'Salvar cardio'}</button><button className="capture" type="button" onClick={()=>{setOpen(false);setEditing(null);}}>Cancelar</button></div></fieldset></form>}
    {error&&<p className="workout-error" role="alert">{error}</p>}
    <details><summary>Histórico de cardio ({entries.length})</summary>{entries.map(item=><article key={item.id}><h4>{item.mode} · {item.date.split('-').reverse().join('/')}</h4><p>{displayNumber(item.minutes,1)} min · {item.intensity}{item.distanceKm!==undefined?` · ${displayNumber(item.distanceKm)} km`:''}</p><p>{item.placement==='before'?'Antes da musculação':item.placement==='after'?'Depois da musculação':'Independente'}{item.workoutTitle?` · ${item.workoutTitle}`:''}{item.speedKmh!==undefined?` · ${displayNumber(item.speedKmh,1)} km/h`:''}{item.inclinePercent!==undefined?` · ${displayNumber(item.inclinePercent,1)}%`:''}{item.heartRate!==undefined?` · ${item.heartRate} bpm`:''}</p><button className="capture" disabled={saving||open} onClick={()=>{setEditing(item);setOpen(true);setError('');}}>Editar registro de {item.mode}</button></article>)}</details>
  </section>;
}
