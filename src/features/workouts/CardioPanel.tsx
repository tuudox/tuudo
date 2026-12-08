import { useWorkoutClock } from './use-workout-clock';
import { Activity, Clock3, HeartPulse, Plus, Route, X } from 'lucide-react';
import { CardioImport } from './CardioImport';
import { CardioTimer } from './CardioTimer';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cardioModes, validateCardio, type CardioEntry } from './cardio';
import type { CardioSettings, TrainingPlan } from './workout-plan';
import { recentWorkoutRange, workoutDate } from './workout-analysis';

export function CardioPanel({plan,onSave,scope}:{plan:TrainingPlan;scope:string;onSave:(plan:TrainingPlan)=>Promise<void>}){
  const now=useWorkoutClock();
  const [open,setOpen]=useState(false),[saving,setSaving]=useState(false);
  const [editing,setEditing]=useState<CardioEntry|null>(null),[error,setError]=useState('');
  const [timerMinutes,setTimerMinutes]=useState<number|undefined>();
  const [suggestedMode,setSuggestedMode]=useState<CardioEntry['mode']|undefined>();
  const [goalEditor,setGoalEditor]=useState(false);
  const [historyLimit,setHistoryLimit]=useState(20);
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
      formRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'});
      formRef.current?.querySelector<HTMLInputElement>('input[name="date"]')?.focus({preventScroll:true});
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
  return <section className="panel workout-targets cardio-dashboard" aria-labelledby="cardio-title">
    <header className="cardio-dashboard-heading">
      <div><span className="eyebrow">ATIVIDADE DIÁRIA</span><h2 id="cardio-title">Cardio no seu ritmo</h2><p>Registre uma atividade ou use o cronômetro. Cada dia ativo conta para sua meta semanal.</p></div>
      <span className="cardio-dashboard-icon" aria-hidden="true"><HeartPulse size={20}/></span>
    </header>

    <section className="cardio-weekly-goal" aria-label="Meta semanal de cardio">
      <div className="cardio-weekly-goal-heading"><div><strong>Meta desta semana</strong><span>{weeklyDays>=settings.weeklyDaysTarget&&weeklyMinutes>=settings.weeklyMinutesTarget?'Meta semanal alcançada. Continue no seu ritmo.':`${weeklyDays} de ${settings.weeklyDaysTarget} dias ativos · ${weeklyMinutes} de ${settings.weeklyMinutesTarget} minutos`}</span></div><button type="button" className="capture" disabled={saving||goalEditor} onClick={()=>setGoalEditor(true)}>Ajustar metas</button></div>
      <div className="cardio-goal-row"><label><span>Dias ativos</span><progress max={settings.weeklyDaysTarget} value={Math.min(weeklyDays,settings.weeklyDaysTarget)} aria-label={`${Math.min(weeklyDays,settings.weeklyDaysTarget)} de ${settings.weeklyDaysTarget} dias ativos`}/></label><label><span>Minutos</span><progress max={settings.weeklyMinutesTarget} value={Math.min(weeklyMinutes,settings.weeklyMinutesTarget)} aria-label={`${Math.min(weeklyMinutes,settings.weeklyMinutesTarget)} de ${settings.weeklyMinutesTarget} minutos`}/></label></div>
      {goalEditor&&<form className="cardio-goal-form" onSubmit={saveGoals}><label>Dias de cardio por semana<input name="daysTarget" type="number" min={1} max={7} step={1} required defaultValue={settings.weeklyDaysTarget}/></label><label>Minutos de cardio por semana<input name="minutesTarget" type="number" min={1} max={2000} step={1} required defaultValue={settings.weeklyMinutesTarget}/></label><div><button className="primary" type="submit" disabled={saving}>{saving?'Salvando…':'Salvar metas'}</button><button className="capture" type="button" disabled={saving} onClick={()=>setGoalEditor(false)}>Cancelar</button></div></form>}
    </section>

    <button className="primary cardio-log-button" type="button" aria-expanded={open} aria-controls={open?'cardio-entry-form':undefined} onClick={()=>{if(open){setOpen(false);setEditing(null);return;}setEditing(null);setSuggestedMode(undefined);setTimerMinutes(undefined);setOpen(true);setError('');}}>{open?<X size={18} />:<Plus size={18} />}{open?'Fechar registro':'Registrar atividade'}</button>
    {error&&<p className="workout-error" role="alert">{error}</p>}
    {open&&<form id="cardio-entry-form" ref={formRef} className="cardio-entry-form" key={editing?.id||`new-${timerMinutes??''}-${suggestedMode??''}`} onSubmit={submit}>
      <fieldset disabled={saving}><legend>{editing?'Editar atividade':'Registrar atividade'}</legend>
        <div className="cardio-entry-primary-fields"><label>Atividade<select name="mode" defaultValue={editing?.mode||suggestedMode||cardioModes[0]}>{cardioModes.map(mode=><option key={mode}>{mode}</option>)}</select></label><label>Duração (min)<input name="minutes" type="text" inputMode="decimal" maxLength={12} required placeholder="Ex.: 25,5" defaultValue={decimalInput(editing?.minutes??timerMinutes)}/></label><label>Data do cardio<input name="date" type="date" required max={workoutDate(now)} defaultValue={editing?.date||workoutDate(now)}/></label><label>Intensidade<select name="intensity" defaultValue={editing?.intensity||'Moderada'}>{['Leve','Moderada','Intensa'].map(value=><option key={value}>{value}</option>)}</select></label></div>
        <label>Distância (km) <span className="cardio-field-hint">Opcional</span><input name="distance" type="text" inputMode="decimal" maxLength={12} placeholder="Ex.: 3,25" defaultValue={decimalInput(editing?.distanceKm)}/></label>
        <details className="cardio-entry-details"><summary>Detalhes e vínculo com musculação</summary><div className="cardio-entry-extra-fields"><label>Velocidade média (km/h)<input name="speed" type="text" inputMode="decimal" maxLength={12} placeholder="Ex.: 8,5" defaultValue={decimalInput(editing?.speedKmh)}/></label><label>Inclinação (%)<input name="incline" type="text" inputMode="decimal" maxLength={12} placeholder="Ex.: 2,5" defaultValue={decimalInput(editing?.inclinePercent)}/></label><label>Frequência cardíaca média (bpm)<input name="heartRate" type="number" inputMode="numeric" min={30} max={250} step={1} defaultValue={editing?.heartRate}/></label><label>Quando fez o cardio<select name="placement" defaultValue={editing?.placement||'independent'}><option value="independent">Sessão independente</option><option value="before">Antes da musculação</option><option value="after">Depois da musculação</option></select></label></div></details>
        <p className="cardio-entry-note">Valores decimais aceitam vírgula ou ponto.</p><div className="cardio-entry-actions"><button className="primary" type="submit" disabled={saving}>{saving?'Salvando…':editing?'Salvar alterações':'Salvar atividade'}</button><button className="capture" type="button" disabled={saving} onClick={()=>{setOpen(false);setEditing(null);setError('');}}>Cancelar</button></div>
      </fieldset>
    </form>}

    <section className="cardio-suggestions" aria-labelledby="cardio-suggestions-title"><div><h3 id="cardio-suggestions-title">Começar com uma sugestão</h3><p>Escolha uma ideia para preencher a atividade e a duração.</p></div><div className="cardio-suggestion-list">{suggestions.map(item=><button type="button" key={item.mode} onClick={()=>{setEditing(null);setTimerMinutes(item.minutes);setSuggestedMode(item.mode);setOpen(true);setError('');}}><span className="cardio-suggestion-icon"><HeartPulse size={17}/></span><span><strong>{item.mode}</strong><small>{item.minutes} min · {item.hint}</small></span><span className="cardio-suggestion-arrow" aria-hidden="true">+</span></button>)}</div></section>

    <section className="cardio-tools" aria-label="Outras formas de registrar cardio">
      <CardioTimer scope={scope} onComplete={minutes=>{setTimerMinutes(minutes);setEditing(null);setSuggestedMode(undefined);setOpen(true);}}/>
      <CardioImport plan={plan} onSave={onSave}/>
    </section>

    <section className="cardio-recent-summary" aria-label="Resumo dos últimos 30 dias"><strong>Últimos 30 dias</strong><div><span><Activity size={16}/><b>{recent.length}</b><small>{recent.length===1?'sessão':'sessões'}</small></span><span><Clock3 size={16}/><b>{recent.reduce((sum,item)=>sum+item.minutes,0).toLocaleString('pt-BR')}</b><small>minutos</small></span><span><Route size={16}/><b>{recent.reduce((sum,item)=>sum+(item.distanceKm||0),0).toLocaleString('pt-BR',{maximumFractionDigits:2})}</b><small>km informados</small></span></div></section>

    <details className="cardio-history"><summary>Histórico <span>{entries.length} registros</span></summary>{entries.length? <>{entries.slice(0,historyLimit).map(item=><article key={item.id}><div><h4>{item.mode}</h4><time dateTime={item.date}>{item.date.split('-').reverse().join('/')}</time></div><p>{displayNumber(item.minutes,1)} min · {item.intensity}{item.distanceKm!==undefined?` · ${displayNumber(item.distanceKm)} km`:''}</p><small>{item.placement==='before'?'Antes da musculação':item.placement==='after'?'Depois da musculação':'Sessão independente'}{item.workoutTitle?` · ${item.workoutTitle}`:''}{item.speedKmh!==undefined?` · ${displayNumber(item.speedKmh,1)} km/h`:''}{item.inclinePercent!==undefined?` · Inclinação ${displayNumber(item.inclinePercent,1)}%`:''}{item.heartRate!==undefined?` · ${item.heartRate} bpm`:''}</small><button type="button" className="capture" disabled={saving||open} onClick={()=>{setEditing(item);setTimerMinutes(undefined);setSuggestedMode(undefined);setOpen(true);setError('');}}>Editar registro</button></article>)}{entries.length>historyLimit&&<button type="button" className="capture" onClick={()=>setHistoryLimit(limit=>limit+20)}>Carregar mais</button>}</>:<p className="cardio-history-empty">Seus registros aparecerão aqui após salvar a primeira atividade.</p>}</details>
  </section>;
}
