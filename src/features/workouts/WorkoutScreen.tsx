import { loadExerciseLibrary } from './exercise-library';
import { WorkoutProgression } from './WorkoutProgression';
import { WorkoutHistoryEditor } from './WorkoutHistoryEditor';
import { WorkoutAchievements } from './WorkoutAchievements';
import { WorkoutBodyPanel } from './WorkoutBodyPanel';
import { WorkoutTargets } from './WorkoutTargets';
import { WorkoutAnalysis } from './WorkoutAnalysis';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Dumbbell, HeartPulse, Sparkles } from 'lucide-react';
import { useAuth } from '../auth/auth-state';
import { useTrainingPlan } from './use-training-plan';

import { assertCustomExercisePhotoLimit, createCardioOnlyPlan, focusLabel, trainingDayLabel, workoutFocusAreas, workoutGoals, type PlannedExercise, type TrainingPlan, type TrainingProfile } from './workout-plan';
import './workouts.css';
import { WorkoutSessionPanel } from './WorkoutSessionPanel';
import { progressionCandidates } from './workout-adaptation';
import { startQuickWorkout, startWorkout, saveWorkoutSession, syncWorkoutSessionWithDay } from './workout-session';
import { WorkoutDayEditor } from './WorkoutDayEditor';
import { WorkoutBlankPlanWizard } from './WorkoutBlankPlanWizard';
import { QuickWorkoutBuilder } from './QuickWorkoutBuilder';
import { generateAiWorkout } from './workout-ai';
import { ExerciseLibrary, PlannedExerciseDetails } from './ExerciseLibrary';
import {exerciseQuantityLabel} from './workout-units';


const wizardSteps=['Objetivo','Frequência','Regiões','Equipamentos','Revisão'];
const defaults:TrainingProfile={goal:'hypertrophy',frequency:3,weekdays:[0,1,2],setup:'full_gym',focus:[],experience:'beginner'};
const setupOptions=[['full_gym','Academia completa'],['home_weights','Academia em casa com pesos'],['bodyweight','Treino com peso corporal'],['studio','Estúdio ou funcional']] as const;
const experienceOptions=[['beginner','Iniciante'],['intermediate','Intermediário'],['advanced','Avançado']] as const;

function WorkoutWizard({initial,onCancel,onSave}:{initial?:TrainingProfile;onCancel:()=>void;onSave:(profile:TrainingProfile)=>Promise<void>}){
  const [step,setStep]=useState(0);
  const [profile,setProfile]=useState<TrainingProfile>(initial?{...initial,focus:[...initial.focus],weekdays:Array.from({length:initial.frequency},(_,index)=>index)}:defaults);
  const [weight,setWeight]=useState(initial?.weightKg?String(initial.weightKg).replace('.',','):'');
  const [height,setHeight]=useState(initial?.heightCm?String(initial.heightCm).replace('.',','):'');
  const [limitations,setLimitations]=useState(initial?.limitations||'');
  const [excluded,setExcluded]=useState(initial?.excludedExercises?.join('; ')||'');
  const [minutes,setMinutes]=useState(initial?.minutes?String(initial.minutes):'');
  const [consent,setConsent]=useState(false);
  const [aiConsent,setAiConsent]=useState(false);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const [equipmentOptions,setEquipmentOptions]=useState<string[]>([]);
  useEffect(()=>{if(step!==3||equipmentOptions.length)return;let active=true;void loadExerciseLibrary().then(library=>{if(active)setEquipmentOptions([...new Set(library.exerciseLibrary.map(item=>item.equipment))].sort());});return()=>{active=false;};},[step,equipmentOptions.length]);
  function next(){setError('');setStep(value=>Math.min(4,value+1));}
  function changeFrequency(value:number){setProfile(current=>({...current,frequency:value,weekdays:Array.from({length:value},(_,index)=>index)}));}
  function toggleFocus(area:TrainingProfile['focus'][number]){setProfile(current=>{const has=current.focus.includes(area);if(has)return {...current,focus:current.focus.filter(value=>value!==area)};return {...current,focus:[...current.focus,area]};});}
  function positiveOptional(value:string,label:string){if(!value.trim())return undefined;const number=Number(value.replace(',','.'));if(!Number.isFinite(number)||number<=0)throw new Error(`${label} precisa ser maior que zero.`);return number;}
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!consent){setError('Confirme onde seu perfil e planejamento serão salvos.');return;}if(!aiConsent){setError('Confirme o envio das preferências ao Gemini para gerar a ficha.');return;}setSaving(true);setError('');try{const nextProfile={...profile,excludedExercises:excluded.split(';').map(value=>value.trim()).filter(Boolean),minutes:minutes?Number(minutes):undefined,weightKg:positiveOptional(weight,'Peso'),heightCm:positiveOptional(height,'Altura'),limitations:limitations.trim()||undefined};await onSave(nextProfile);}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível gerar a ficha.');}finally{setSaving(false);}}
  return <section className="workout-wizard panel" aria-labelledby="workout-wizard-title"><div className="workout-wizard-heading"><div><span className="eyebrow">{initial?'AJUSTAR SUGESTÃO':'NOVA SUGESTÃO'} · ETAPA {step+1} DE 5</span><h3 id="workout-wizard-title">{['Seu objetivo','Sua rotina semanal','Regiões do corpo','Equipamentos e tempo','Revisão e privacidade'][step]}</h3><p>{['Escolha seu foco principal. A sugestão será editável.','Defina a frequência e os dias que funcionam para sua rotina.','Escolha corpo inteiro ou as regiões que quer priorizar.','Informe seus recursos para adaptar os exercícios e o tempo.','Revise as opções e autorize a geração da sua sugestão.'][step]}</p></div><button className="capture" type="button" onClick={onCancel}>{initial?'Cancelar':'Fechar'}</button></div>
    <nav className="workout-step-nav workout-step-nav-five" aria-label="Etapas da sugestão">{wizardSteps.map((label,index)=><span key={label} className={index===step?'active':index<step?'done':''} aria-current={index===step?'step':undefined}><i>{index<step?<Check size={13}/>:index+1}</i>{label}</span>)}</nav>
    <div className="workout-progress" role="progressbar" aria-label="Progresso da configuração" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step+1}><i style={{width:`${(step+1)*20}%`}}/></div>
    <form onSubmit={submit}>
      {step===0&&<fieldset className="workout-fieldset"><legend>Qual é seu objetivo principal?</legend><p>Escolha o que mais importa agora; isso orienta o volume e a organização dos treinos.</p><div className="workout-choice-grid">{workoutGoals.map(item=><label key={item.value} className={`workout-choice ${profile.goal===item.value?'selected':''}`}><input type="radio" name="goal" value={item.value} checked={profile.goal===item.value} onChange={()=>setProfile(current=>({...current,goal:item.value}))}/><span>{item.label}</span>{profile.goal===item.value&&<Check size={17}/>}</label>)}</div></fieldset>}
      {step===1&&<fieldset className="workout-fieldset"><legend>Qual é sua frequência média?</legend><label className="workout-inline-label">Treinos por semana<select aria-label="Treinos por semana" value={profile.frequency} onChange={event=>changeFrequency(Number(event.target.value))}>{[2,3,4,5,6,7].map(value=><option key={value} value={value}>{value} treinos</option>)}</select></label><p>Isso organiza a divisão da ficha. Você escolhe em quais dias treinar e pode seguir a sequência no seu ritmo, respeitando a recuperação.</p></fieldset>}
      {step===2&&<fieldset className="workout-fieldset"><legend>Quer dar mais atenção a alguma região?</legend><p>Escolha corpo inteiro ou marque as regiões que quer priorizar. Você pode selecionar quantas precisar.</p><div className="workout-focus-options"><button type="button" aria-pressed={profile.focus.length===0} className={profile.focus.length===0?'selected':' '} onClick={()=>setProfile(current=>({...current,focus:[]}))}>Corpo inteiro</button>{workoutFocusAreas.map(area=><button type="button" key={area.value} aria-pressed={profile.focus.includes(area.value)} className={profile.focus.includes(area.value)?'selected':''} onClick={()=>toggleFocus(area.value)}>{area.label}</button>)}</div></fieldset>}
      {step===3&&<><fieldset className="workout-fieldset"><legend>Onde você costuma treinar?</legend><div className="workout-choice-grid">{setupOptions.map(([value,label])=><label key={value} className={`workout-choice ${profile.setup===value?'selected':''}`}><input type="radio" name="setup" value={value} checked={profile.setup===value} onChange={()=>setProfile(current=>({...current,setup:value}))}/><span>{label}</span>{profile.setup===value&&<Check size={17}/>}</label>)}</div></fieldset><fieldset className="workout-fieldset"><legend>Equipamentos e tempo disponíveis</legend><label className="workout-inline-label">Tempo por treino (minutos, opcional)<input type="number" min={10} max={120} value={minutes} onChange={event=>setMinutes(event.target.value)}/></label><p>Se não marcar equipamentos, usamos o tipo de local escolhido acima.</p><div className="workout-focus-options">{equipmentOptions.map(gear=><button type="button" key={gear} aria-pressed={profile.equipment?.includes(gear)||false} onClick={()=>setProfile(current=>({...current,equipment:current.equipment?.includes(gear)?current.equipment.filter(item=>item!==gear):[...(current.equipment||[]),gear]}))}>{gear}</button>)}</div></fieldset><label className="workout-inline-label">Experiência com treino<select aria-label="Experiência com treino" value={profile.experience} onChange={event=>setProfile(current=>({...current,experience:event.target.value as TrainingProfile['experience']}))}>{experienceOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="workout-limitations">Exercícios a evitar <span>Opcional · separe os nomes por ponto e vírgula</span><textarea maxLength={2000} value={excluded} onChange={event=>setExcluded(event.target.value)} placeholder="Ex.: Leg press; Prancha"/></label></>}
      {step===4&&<><fieldset className="workout-fieldset"><legend>Quer salvar medidas no seu perfil?</legend><p>O peso e a altura são opcionais e não serão enviados à IA.</p><div className="workout-measure-grid"><label>Peso (kg)<input inputMode="decimal" value={weight} onChange={event=>setWeight(event.target.value.replace(/[^\d,.]/g,''))} placeholder="Opcional"/></label><label>Altura (cm)<input inputMode="decimal" value={height} onChange={event=>setHeight(event.target.value.replace(/[^\d,.]/g,''))} placeholder="Opcional"/></label></div></fieldset><label className="workout-limitations">Lesões, dores ou movimentos que prefere evitar <span>Opcional</span><textarea maxLength={500} rows={3} value={limitations} onChange={event=>setLimitations(event.target.value)} placeholder="Ex.: evito impacto no joelho"/></label><div className="workout-privacy"><HeartPulse size={19}/><p>As preferências de treino são enviadas ao Google Gemini para gerar a sugestão. Peso, altura e observações sobre dores ou lesões não são enviados.</p></div><label className="workout-consent"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/><span>Entendi onde meu perfil e planejamento serão salvos.</span></label><label className="workout-consent"><input type="checkbox" checked={aiConsent} onChange={event=>setAiConsent(event.target.checked)}/><span>Autorizo enviar minhas preferências de treino ao Google Gemini para gerar uma sugestão.</span></label></>}
      {error&&<p className="workout-error" role="alert">{error}</p>}
      <div className="workout-wizard-actions">{step>0&&<button type="button" className="capture" onClick={()=>{setStep(value=>value-1);setError('');}}><ArrowLeft size={17}/>Voltar</button>}{step<4?<button type="button" className="primary" onClick={next}>Continuar<ArrowRight size={17}/></button>:<button type="submit" className="primary" disabled={saving||!consent||!aiConsent}>{saving?'Gerando…':<><Sparkles size={17}/>Gerar ficha com IA</>}</button>}</div>
    </form>
  </section>;
}

export function WorkoutScreen(){
  const navigate=useNavigate();
  const [searchParams]=useSearchParams();
  const auth=useAuth();
  const userId=auth.session?.user.id;
  const {plan,loading,error,status,setError,setStatus,persist,conflict,resolve,retrySync}=useTrainingPlan(userId);
  const [editing,setEditing]=useState(false);
  const [creatingBlank,setCreatingBlank]=useState(searchParams.get('create')==='manual');
  const [creatingQuick,setCreatingQuick]=useState(searchParams.get('create')==='quick');
  const [manualSetup,setManualSetup]=useState(searchParams.get('create')==='manual');
  const [editingDay,setEditingDay]=useState<number|null>(null);
  const [sessionMinimized,setSessionMinimized]=useState(false);
  const activeSession=plan?.sessions?.find(session=>!session.finishedAt);
  async function save(profile:TrainingProfile){const generated=await generateAiWorkout(profile,auth.session?.access_token);await persistPlan({...generated,sessions:plan?.sessions,targets:plan?.targets,cardio:plan?.cardio,measures:plan?.measures,customExercises:plan?.customExercises,workoutReminders:plan?.workoutReminders});}
  async function persistPlan(next:TrainingPlan){await persist(next);setEditing(false);setEditingDay(null);}
  async function saveEditedDay(next:TrainingPlan){
    const active=next.sessions?.find(session=>!session.finishedAt);
    const editedDay=next.days.find(day=>day.weekday===editingDay);
    if(!active||!editedDay){await persistPlan(next);return;}
    const synced=syncWorkoutSessionWithDay(active,editedDay);
    await persistPlan({...next,sessions:next.sessions!.map(session=>session.id===active.id?synced:session)});
  }
  async function saveActiveReplacement(nextSession:import('./workout-session').WorkoutSession,targetIndex:number,previous:PlannedExercise){
    if(!plan)throw new Error('Sua ficha não está disponível para salvar a troca.');
    const day=plan.days.find(item=>item.weekday===nextSession.weekday);
    const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
    const matchesPrevious=(item:PlannedExercise)=>previous.customExerciseId||item.customExerciseId
      ?item.customExerciseId===previous.customExerciseId
      :normalize(item.name)===normalize(previous.name)&&item.focus===previous.focus;
    const matchingIndices=day?.exercises.flatMap((item,index)=>matchesPrevious(item)?[index]:[])||[];
    const dayIndex=matchingIndices.includes(targetIndex)?targetIndex:matchingIndices.length===1?matchingIndices[0]:-1;
    const newExerciseIndex=nextSession.activeExerciseIndex??targetIndex;
    const replacement=nextSession.exercises[newExerciseIndex];
    if(!replacement)throw new Error('Não foi possível localizar o novo exercício na sessão.');
    const sessions=(plan.sessions||[]).map(item=>item.id===nextSession.id?nextSession:item);
    if(!day||dayIndex<0){
      await persist({...plan,sessions});
      return;
    }
    const exercises=day.exercises.map((item,index)=>{
      if(index!==dayIndex)return item;
      const updated:PlannedExercise={...item,name:replacement.name,focus:replacement.focus,loadKg:undefined};
      if(replacement.customExerciseId)updated.customExerciseId=replacement.customExerciseId;else delete updated.customExerciseId;
      return updated;
    });
    const days=plan.days.map(item=>item.weekday===day.weekday?{...item,exercises,focus:[...new Set(exercises.map(exercise=>exercise.focus))]}:item);
    await persist({...plan,days,sessions});
  }
  async function saveCustomExercises(customExercises:NonNullable<TrainingPlan['customExercises']>){if(!plan)throw new Error('Crie uma ficha antes de salvar exercícios pessoais.');assertCustomExercisePhotoLimit(plan.customExercises||[],customExercises);const byId=new Map(customExercises.map(item=>[item.id,item]));const days=plan.days.map(day=>{const exercises=day.exercises.map(exercise=>{const custom=exercise.customExerciseId?byId.get(exercise.customExerciseId):undefined;return custom?{...exercise,name:custom.name,focus:custom.focus}:{...exercise};});return {...day,exercises,focus:[...new Set(exercises.map(exercise=>exercise.focus))]};});await persist({...plan,customExercises,days});}
  async function saveExerciseForDay(weekday:number,exerciseIndex:number,currentCustomId:string|undefined,custom:NonNullable<TrainingPlan['customExercises']>[number]){if(!plan)throw new Error('Sua ficha não está disponível para salvar.');const customExercises=[...(plan.customExercises||[]).filter(item=>item.id!==custom.id&&item.id!==currentCustomId),custom];assertCustomExercisePhotoLimit(plan.customExercises||[],customExercises);const days=plan.days.map(day=>{const exercises=day.exercises.map((item,index)=>{const linked=currentCustomId===custom.id&&item.customExerciseId===custom.id;const selected=day.weekday===weekday&&index===exerciseIndex;return linked||selected?{...item,name:custom.name,focus:custom.focus,customExerciseId:custom.id}:{...item};});return {...day,exercises,focus:[...new Set(exercises.map(item=>item.focus))]};});await persist({...plan,customExercises,days});}
  async function saveManualDay(next:TrainingPlan){
    await persist(next);
    const nextDay=next.days.find(day=>day.weekday!==editingDay&&day.exercises.length===0);
    if(nextDay){setEditingDay(nextDay.weekday);return;}
    setManualSetup(false);setEditingDay(null);
  }
  useEffect(()=>{if(!loading&&location.hash){const element=document.getElementById(location.hash.slice(1));element?.scrollIntoView({block:'start'});}},[loading,plan?.generatedAt]);
  if(loading)return <section className="panel workout-loading" role="status">Carregando sua área de treinos…</section>;
  return <section className="workout-screen" aria-labelledby="workout-title"><div className="workout-hero"><div><span className="eyebrow">Seu movimento</span><h2 id="workout-title">Encontre seu ritmo.</h2><p>Seu objetivo, seu tempo, seu treino.</p></div><Dumbbell size={36}/></div>
    {conflict&&<section className="panel workout-targets"><h3>Resolver sincronização</h3><p>As duas versões têm alterações. Escolha qual versão da ficha deseja manter.</p><button className="capture" onClick={()=>void resolve(true)}>Manter versão deste aparelho</button><button className="capture" onClick={()=>void resolve(false)}>Usar versão da conta</button></section>}
    {plan&&!plan.cardioOnly&&!editing&&editingDay===null&&!plan.sessions?.some(session=>!session.finishedAt)&&<nav className="workout-jump" aria-label="Navegar na área de treinos"><a href="#workout-title">Fichas</a><a href="/treinos?tab=cardio">Cardio</a><a href="#workout-analysis-title">Evolução</a><a href="#workout-targets-title">Metas</a><a href="#exercise-library-title">Exercícios</a></nav>}
    {userId&&<button className="capture workout-sync" type="button" onClick={()=>void retrySync()}>Sincronizar agora</button>}
    {status&&<p className="workout-status" role="status">{status}</p>}{error&&<p className="workout-error" role="alert">{error}</p>}
    {!conflict&&editingDay!==null&&plan?<WorkoutDayEditor key={`${userId||'local'}-${editingDay}`} plan={plan} weekday={editingDay} manualSetup={manualSetup} onCancel={()=>{setManualSetup(false);setEditingDay(null);}} onSave={manualSetup?saveManualDay:saveEditedDay}/>:!conflict&&activeSession&&!sessionMinimized?<WorkoutSessionPanel customExercises={plan!.customExercises||[]} progressionReadyExercises={progressionCandidates(plan!)} history={plan!.sessions||[]} storageScope={userId||'demo'} session={activeSession} onSave={async session=>{await persistPlan(saveWorkoutSession(plan!,session));}} onSaveReplacement={saveActiveReplacement} onEditPlan={plan!.days.some(day=>day.weekday===activeSession.weekday)?()=>{setStatus('');setManualSetup(false);setEditingDay(activeSession.weekday);}:undefined} onClose={()=>{setSessionMinimized(true);navigate('/treinos?tab=home',{replace:true});}} onFinished={()=>{setSessionMinimized(false);navigate('/treinos?tab=progress',{replace:true});}}/>:creatingQuick?<QuickWorkoutBuilder onCancel={()=>{setCreatingQuick(false);navigate('/treinos?tab=home',{replace:true});}} onStart={async exercises=>{const base=plan||createCardioOnlyPlan();await persist(startQuickWorkout(base,exercises));setCreatingQuick(false);}}/>:creatingBlank?<WorkoutBlankPlanWizard existingPlan={plan} onCancel={()=>{setCreatingBlank(false);setManualSetup(false);navigate('/treinos?tab=plan',{replace:true});}} onCreate={async (blankPlan,firstDay)=>{await persist(blankPlan);setCreatingBlank(false);setManualSetup(true);setEditingDay(firstDay);navigate('/treinos?view=legacy',{replace:true});}}/>:editing?<WorkoutWizard key={plan?.generatedAt||'new'} initial={plan?.profile} onCancel={()=>setEditing(false)} onSave={save}/>:plan&&!plan.cardioOnly?<>
      {activeSession&&sessionMinimized&&<section className="panel workout-session-resume" aria-label="Treino em andamento"><div><span className="eyebrow">SESSÃO EM ANDAMENTO</span><h3>{activeSession.title}</h3><p>{activeSession.sets.length} série(s) salvas · seu progresso foi mantido.</p></div><button className="primary" type="button" onClick={()=>setSessionMinimized(false)}>Retomar treino</button></section>}
      <section className="panel workout-plan-summary"><div><span className="eyebrow">SUA PROGRAMAÇÃO</span><h3>{plan.split}</h3><p>{workoutGoals.find(item=>item.value===plan.profile.goal)?.label} · {plan.profile.frequency} treinos por semana · {plan.profile.experience==='beginner'?'iniciante':plan.profile.experience==='intermediate'?'intermediário':'avançado'}</p></div><div className="workout-plan-actions"><button className="capture" onClick={()=>setEditing(true)}>Ajustar preferências da sugestão</button><button className="capture" onClick={()=>{setManualSetup(true);setCreatingBlank(true);}}>Criar ficha manualmente</button><small>Gerar outra sugestão substitui as fichas atuais. Histórico e registros ficam salvos.</small></div></section>
      <div className="workout-day-grid">{plan.days.map((day,dayIndex)=><article className="panel workout-day" key={day.weekday}><div className="workout-day-head"><span>{trainingDayLabel(dayIndex)}</span><h3>{day.title}</h3><button className="primary" type="button" onClick={()=>{setError('');void persistPlan(startWorkout(plan,day.weekday)).catch(reason=>setError(reason instanceof Error?reason.message:'Não foi possível iniciar o treino.'));}}>Iniciar {trainingDayLabel(dayIndex)}</button><button className="capture" type="button" onClick={()=>void persistPlan(startWorkout(plan,day.weekday,new Date().toISOString(),20)).catch(reason=>setError(reason instanceof Error?reason.message:'Não foi possível iniciar.'))}>Versão reduzida · até 20 min</button><small className="workout-quick-hint">Adapta esta ficha com menos séries e exercícios para um treino mais curto. O tempo é estimado.</small><button className="capture" type="button" onClick={()=>{setStatus('');setManualSetup(false);setEditingDay(day.weekday);}}>Editar {trainingDayLabel(dayIndex)}</button></div><p>Foco: {day.focus.map(focusLabel).join(' · ')}</p><details className="workout-day-preview"><summary>Ver os {day.exercises.length} exercícios da ficha</summary><ul>{day.exercises.map((exercise,index)=><li key={`${exercise.focus}-${index}`}><div className="workout-exercise-body"><b>{exercise.name}</b><PlannedExerciseDetails name={exercise.name} focus={exercise.focus} customExerciseId={exercise.customExerciseId} customExercises={plan.customExercises||[]} onSaveCustomExercise={(custom,previousId)=>saveExerciseForDay(day.weekday,index,exercise.customExerciseId||previousId,custom)}/><small>{focusLabel(exercise.focus)} · {exercise.sets} séries × {exerciseQuantityLabel(exercise.reps)}</small></div><small>{exercise.restSeconds} s descanso</small></li>)}</ul></details></article>)}</div>
      <WorkoutTargets plan={plan} onSave={persistPlan}/><WorkoutAchievements plan={plan}/><WorkoutProgression plan={plan} onSave={persistPlan}/><WorkoutAnalysis sessions={plan.sessions||[]}/><WorkoutBodyPanel sessions={plan.sessions||[]}/>
      {!!plan.sessions?.some(session=>session.finishedAt)&&<section className="panel workout-history"><h3>Histórico de treinos</h3>{plan.sessions.filter(session=>session.finishedAt).slice().reverse().map(session=><details key={session.id}><summary>{session.title} · {new Date(session.startedAt).toLocaleDateString('pt-BR')} · {session.sets.length} séries</summary><p>{session.fatigue!==undefined?`Cansaço: ${session.fatigue}/10`:''}{session.soreness!==undefined?` · Dor muscular: ${session.soreness}/10`:''}</p>{session.exercises.map((exercise,index)=><div key={index}><strong>{exercise.name}</strong><p>{session.sets.filter(set=>set.exerciseIndex===index).map(set=>`Série ${set.setIndex+1}: ${set.value} ${set.unit==='seconds'?'s':'rep'} / ${set.loadKg} kg (${set.kind==='warmup'?'aquecimento':'trabalho'}${set.rir!==undefined?`, RIR ${set.rir}`:''}${set.effort!==undefined?`, esforço ${set.effort}/10`:''})`).join(' · ')||'Sem séries registradas'}</p></div>)}<WorkoutHistoryEditor session={session} onSave={async next=>{await persistPlan(saveWorkoutSession(plan,next));}}/></details>)}</section>}
      <p className="workout-disclaimer">Sugestão geral e editável, não é prescrição médica ou avaliação profissional. Aumente cargas gradualmente e interrompa movimentos que causem dor. {plan.profile.limitations&&'Você informou uma limitação; ajuste os exercícios com orientação profissional.'} {plan.profile.weightKg&&`Peso no perfil: ${plan.profile.weightKg} kg.`} {plan.profile.heightCm&&`Altura: ${plan.profile.heightCm} cm.`}</p>
    </>:creatingQuick?<QuickWorkoutBuilder onCancel={()=>{setCreatingQuick(false);navigate('/treinos?tab=home',{replace:true});}} onStart={async exercises=>{const base=plan||createCardioOnlyPlan();await persist(startQuickWorkout(base,exercises));setCreatingQuick(false);}}/>:creatingBlank?<WorkoutBlankPlanWizard existingPlan={null} onCancel={()=>{setCreatingBlank(false);setManualSetup(false);navigate('/treinos?tab=plan',{replace:true});}} onCreate={async (blankPlan,firstDay)=>{await persist(blankPlan);setCreatingBlank(false);setManualSetup(true);setEditingDay(firstDay);navigate('/treinos?view=legacy',{replace:true});}}/>:<section className="panel workout-welcome"><div className="workout-welcome-heading"><span className="workout-welcome-icon"><Dumbbell size={22}/></span><div><span className="eyebrow">PLANEJAMENTO</span><h3>Como quer montar sua ficha?</h3><p>Escolha uma forma de começar. Você poderá editar os exercícios depois.</p></div></div><div className="workout-start-options"><article className="workout-start-option workout-start-ai"><div><span className="workout-start-icon"><Sparkles size={20}/></span><h4>Sugerida para mim</h4><p>Responda sobre objetivo, rotina e equipamentos. O Gemini monta uma ficha para você ajustar.</p></div><button className="primary" onClick={()=>{setError('');setEditing(true);}}>Gerar sugestão com IA <ArrowRight size={17}/></button><small>Geração gratuita sujeita ao limite de uso do Google.</small></article><article className="workout-start-option"><div><span className="workout-start-icon"><Dumbbell size={20}/></span><h4>Quero montar sozinho</h4><p>Escolha os dias e adicione cada exercício, série, repetição e descanso manualmente.</p></div><button className="capture" onClick={()=>{setManualSetup(true);setCreatingBlank(true);}}>Criar ficha em branco <ArrowRight size={17}/></button></article></div></section>}
    {!editing&&!creatingQuick&&!creatingBlank&&editingDay===null&&!plan?.sessions?.some(session=>!session.finishedAt)&&<ExerciseLibrary customExercises={plan?.customExercises||[]} onSaveCustomExercises={plan?saveCustomExercises:undefined}/>}
  </section>;
}
