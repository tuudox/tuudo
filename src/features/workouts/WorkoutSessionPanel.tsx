import { WorkoutSetEntry } from './WorkoutSetEntry';
import { useEffect, useState, type FormEvent } from 'react';
import { PlannedExerciseDetails } from './ExerciseLibrary';
import { recordWorkoutSet, previousWorkoutSet, remainingRest, type WorkoutSession } from './workout-session';

export function WorkoutSessionPanel({ session, history, storageScope, onSave }: { session:WorkoutSession; history:WorkoutSession[]; storageScope:string; onSave:(session:WorkoutSession)=>Promise<void> }) {
  const [now,setNow]=useState(()=>Date.now());
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),500);return()=>window.clearInterval(timer);},[]);
  useEffect(()=>{if(session.restUntil||!('serviceWorker' in navigator))return;void navigator.serviceWorker.getRegistration().then(async registration=>{if(!registration)return;const notifications=await registration.getNotifications({tag:`tuudo-workout-${session.id}`});notifications.forEach(notification=>notification.close());}).catch(()=>{});},[session.id,session.restUntil]);
  const rest=remainingRest(session.restUntil,now);
  const nextIndex=session.exercises.findIndex((exercise,index)=>session.sets.filter(set=>set.exerciseIndex===index).length<exercise.sets);
  const nextExercise=session.exercises[nextIndex];
  const total=session.exercises.reduce((sum,exercise)=>sum+exercise.sets,0);
  async function save(next:WorkoutSession){setSaving(true);setError('');try{await onSave(next);return true;}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar a série.');return false;}finally{setSaving(false);}}
  async function handleComplete(event:FormEvent<HTMLFormElement>,exerciseIndex:number,setIndex:number){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const value=Number(data.get('value')),loadKg=Number(String(data.get('load')||'0').replace(',','.'));
    const unit=data.get('unit') as 'reps'|'seconds';
    try{return await save(recordWorkoutSet(session,{exerciseIndex,setIndex,value,unit,loadKg,kind:data.get('kind') as 'work'|'warmup',effort:data.get('effort')?Number(data.get('effort')):undefined}));}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível registrar a série.');return false;}
  }
  return <section className="panel workout-session" aria-labelledby="session-title">
    <h3 id="session-title">Treino em andamento: {session.title}</h3>
    <p>{session.sets.length} de {total} séries registradas. Séries concluídas são salvas no planejamento. Campos em preenchimento ficam como rascunho neste dispositivo.</p>
    <div className="workout-rest"><button className="capture" disabled={saving} onClick={()=>void save(session.pausedRestSeconds!==undefined?{...session,restUntil:Date.now()+session.pausedRestSeconds*1000,pausedRestSeconds:undefined}:{...session,pausedRestSeconds:remainingRest(session.restUntil,Date.now()),restUntil:undefined})}>{session.pausedRestSeconds!==undefined?'Retomar treino':'Pausar treino'}</button><strong role="timer" aria-label="Descanso restante">{Math.floor(rest/60)}:{String(rest%60).padStart(2,'0')}</strong><span>{rest?'Descanso entre séries':session.restUntil?'Descanso encerrado. Continue quando estiver pronto.':'O descanso começa ao concluir uma série.'}</span><button className="capture" disabled={saving} onClick={()=>void save({...session,restUntil:Math.max(Date.now(),session.restUntil||0)+30000})}>Mais 30 s</button><button className="capture" disabled={saving||!session.restUntil} onClick={()=>void save({...session,restUntil:undefined})}>Encerrar descanso</button></div>
    {nextExercise&&<aside className="workout-next"><h4>Próximo exercício: {nextExercise.name}</h4><p>{nextExercise.sets} séries × {nextExercise.reps} · {nextExercise.loadKg!==undefined?`Carga planejada: ${nextExercise.loadKg} kg`:'Consulte a referência anterior na série'}</p><a href={`#workout-exercise-${nextIndex}`}>Ir para a próxima série</a><PlannedExerciseDetails name={nextExercise.name}/></aside>}
    {error&&<p role="alert" className="workout-error">{error}</p>}
    {session.exercises.map((exercise,exerciseIndex)=><section className="workout-session-exercise" id={`workout-exercise-${exerciseIndex}`} key={exerciseIndex}><h4>{exercise.name}</h4><p>Planejado: {exercise.sets} séries × {exercise.reps} · {exercise.restSeconds} s de descanso</p><PlannedExerciseDetails name={exercise.name}/>
      {Array.from({length:exercise.sets},(_,setIndex)=>{
        const completed=session.sets.find(set=>set.exerciseIndex===exerciseIndex&&set.setIndex===setIndex);
        const previous=previousWorkoutSet(history,session,exercise.name,setIndex);
        return completed?<div className="workout-completed-set" key={setIndex}><span><strong>Série {setIndex+1} concluída · {completed.kind==='warmup'?'Aquecimento':'Trabalho'}</strong><br/>{completed.value} {completed.unit==='seconds'?'s':'repetições'} · {completed.loadKg.toLocaleString('pt-BR')} kg{completed.effort!==undefined&&` · Esforço ${completed.effort}/10`}</span><button className="capture" disabled={saving} onClick={()=>void save({...session,restUntil:undefined,sets:session.sets.filter(set=>set!==completed)})} aria-label={`Desfazer ${exercise.name}, série ${setIndex+1}`}>Desfazer</button></div>:<WorkoutSetEntry key={setIndex} storageKey={`tuudo.workout.draft.${storageScope}.${session.id}.${exerciseIndex}.${setIndex}`} previous={previous|| (exercise.loadKg!==undefined?{exerciseIndex,setIndex,value:0,unit:/\bs\b|segundo/i.test(exercise.reps)?'seconds':'reps',loadKg:exercise.loadKg,completedAt:session.startedAt}:undefined)} timed={/\bs\b|segundo/i.test(exercise.reps)} index={setIndex} disabled={saving||session.pausedRestSeconds!==undefined} onComplete={event=>handleComplete(event,exerciseIndex,setIndex)}/>;
      })}
    </section>)}
    <p>O cronômetro nesta tela não reproduz áudio. Avisos fora do app dependem da ativação e da conexão. Durante o uso offline, o cronômetro continua visualmente.</p>
    <form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void save({...session,finishedAt:new Date().toISOString(),restUntil:undefined,pausedRestSeconds:undefined,fatigue:data.get('fatigue')?Number(data.get('fatigue')):undefined,soreness:data.get('soreness')?Number(data.get('soreness')):undefined});}}>
      <fieldset disabled={saving} className="workout-session-review"><legend>Como foi o treino? (opcional)</legend><label>Cansaço, de 0 a 10<input name="fatigue" type="number" min={0} max={10}/></label><label>Dor muscular, de 0 a 10<input name="soreness" type="number" min={0} max={10}/></label><button className="primary" type="submit">Encerrar treino ({session.sets.length}/{total} séries)</button></fieldset>
    </form>
  </section>;
}
