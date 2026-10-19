import {WorkoutSetEntry} from './WorkoutSetEntry';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {ExerciseVisual} from './ExerciseVisual';
import {findLibraryExercise} from './exercise-library';
import {recordWorkoutSet,previousWorkoutSet,remainingRest,type WorkoutSession} from './workout-session';

export function WorkoutSessionPanel({session,history,storageScope,onSave,notifications}:{session:WorkoutSession;history:WorkoutSession[];storageScope:string;onSave:(session:WorkoutSession)=>Promise<void>;notifications?:ReactNode}){
  const [now,setNow]=useState(()=>Date.now());
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const [selected,setSelected]=useState(()=>Math.max(0,session.exercises.findIndex((exercise,index)=>session.sets.filter(set=>set.exerciseIndex===index).length<exercise.sets)));
  const [sheet,setSheet]=useState<'instructions'|'notifications'|'finish'|'records'|null>(null);
  const panel=useRef<HTMLElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(sheet&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[sheet]);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),500);const overflow=document.body.style.overflow;document.body.style.overflow='hidden';panel.current?.focus();return()=>{window.clearInterval(timer);document.body.style.overflow=overflow;};},[]);
  useEffect(()=>{if(session.restUntil||!('serviceWorker' in navigator))return;void navigator.serviceWorker.getRegistration().then(async registration=>{if(!registration)return;const notifications=await registration.getNotifications({tag:`tuudo-workout-${session.id}`});notifications.forEach(notification=>notification.close());}).catch(()=>{});},[session.id,session.restUntil]);
  const exerciseIndex=Math.min(selected,session.exercises.length-1),exercise=session.exercises[exerciseIndex];
  const rest=remainingRest(session.restUntil,now),paused=session.pausedRestSeconds!==undefined;
  const displayedRest=paused?session.pausedRestSeconds!:rest;
  const setIndex=Array.from({length:exercise.sets},(_,index)=>index).find(index=>!session.sets.some(set=>set.exerciseIndex===exerciseIndex&&set.setIndex===index));
  const total=session.exercises.reduce((sum,item)=>sum+item.sets,0);
  const completed=session.sets.filter(set=>set.exerciseIndex===exerciseIndex);
  const previous=setIndex!==undefined?previousWorkoutSet(history,session,exercise.name,setIndex):undefined;
  const library=findLibraryExercise(exercise.name);
  async function save(next:WorkoutSession){setSaving(true);setError('');try{await onSave(next);return true;}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar a série.');return false;}finally{setSaving(false);}}
  async function handleComplete(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(setIndex===undefined)return false;
    const data=new FormData(event.currentTarget);
    try{return await save(recordWorkoutSet(session,{exerciseIndex,setIndex,value:Number(data.get('value')),unit:data.get('unit') as 'reps'|'seconds',loadKg:Number(String(data.get('load')||'0').replace(',','.')),kind:data.get('kind') as 'work'|'warmup',effort:data.get('effort')?Number(data.get('effort')):undefined}));}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível registrar a série.');return false;}
  }
  return createPortal(<section ref={panel} tabIndex={-1} className="workout-player" aria-labelledby="session-title">
    <header className="workout-player-head"><div><h3 id="session-title">Treino em andamento: {session.title}</h3><small>{session.sets.length}/{total} séries salvas</small></div><button className="capture" onClick={()=>setSheet('notifications')}>Avisos</button><button className="capture" onClick={()=>setSheet('finish')}>Finalizar</button></header>
    <div className="workout-player-content">
      <label className="workout-player-picker">Exercício {exerciseIndex+1} de {session.exercises.length}<select aria-label="Exercício do treino" value={exerciseIndex} onChange={event=>setSelected(Number(event.target.value))}>{session.exercises.map((item,index)=><option key={index} value={index}>{index+1}. {item.name}</option>)}</select></label>
      <div className="workout-player-exercise"><h4>{exercise.name}</h4><span>{exercise.sets} séries × {exercise.reps} · {exercise.restSeconds} s de descanso</span></div>
      <ExerciseVisual key={exercise.name} name={exercise.name} focus={exercise.focus}/>
      <div className="workout-player-tools"><button className="capture" onClick={()=>setSheet('instructions')}>Como executar</button><button className="capture" onClick={()=>setSheet('records')}>Séries salvas ({completed.length}/{exercise.sets})</button></div>
      <div className="workout-player-rest"><strong role="timer" aria-label="Descanso restante">{Math.floor(displayedRest/60)}:{String(displayedRest%60).padStart(2,'0')}</strong><span>{paused?'Treino pausado':rest?'Descansando':session.restUntil?'Pronto para continuar':'Descanso após cada série'}</span><div><button className="capture" disabled={saving} onClick={()=>void save(paused?{...session,restUntil:Date.now()+displayedRest*1000,pausedRestSeconds:undefined}:{...session,pausedRestSeconds:remainingRest(session.restUntil,Date.now()),restUntil:undefined})}>{paused?'Retomar treino':'Pausar treino'}</button><button className="capture" disabled={saving||paused} onClick={()=>void save({...session,restUntil:Math.max(Date.now(),session.restUntil||0)+30000})}>Mais 30 s</button><button className="capture" disabled={saving||paused||!session.restUntil} onClick={()=>void save({...session,restUntil:undefined})}>Encerrar descanso</button></div></div>
      {error&&<p role="alert" className="workout-error">{error}</p>}
      {setIndex!==undefined?<WorkoutSetEntry key={`${exerciseIndex}-${setIndex}`} storageKey={`tuudo.workout.draft.${storageScope}.${session.id}.${exerciseIndex}.${setIndex}`} previous={previous||(exercise.loadKg!==undefined?{exerciseIndex,setIndex,value:0,unit:/\bs\b|segundo/i.test(exercise.reps)?'seconds':'reps',loadKg:exercise.loadKg,completedAt:session.startedAt}:undefined)} timed={/\bs\b|segundo/i.test(exercise.reps)} index={setIndex} disabled={saving||paused} onComplete={handleComplete}/>:<div className="workout-player-done"><strong>Exercício concluído!</strong><p>{completed.length} séries salvas.</p></div>}
    </div>
    <footer className="workout-player-nav"><button className="capture" disabled={exerciseIndex===0||saving} onClick={()=>setSelected(index=>index-1)}>Anterior</button><span>{exerciseIndex+1}/{session.exercises.length}</span>{exerciseIndex<session.exercises.length-1?<button className="primary" disabled={saving} onClick={()=>setSelected(index=>index+1)}>Próximo exercício</button>:<button className="primary" onClick={()=>setSheet('finish')}>Concluir treino</button>}</footer>
    {sheet&&<dialog ref={dialog} className="workout-player-sheet" aria-label={sheet==='finish'?'Finalizar treino':sheet==='notifications'?'Avisos de descanso':sheet==='records'?'Séries salvas':'Como executar'} onCancel={event=>{event.preventDefault();setSheet(null);}}><button autoFocus className="capture workout-sheet-close" onClick={()=>setSheet(null)}>Voltar ao exercício</button>
      {sheet==='instructions'&&<><h3>{exercise.name}</h3>{library?<><p>{library.equipment} · {library.primary}</p><ol>{library.instructions.map(step=><li key={step}>{step}</li>)}</ol></>:<p>Este exercício personalizado não possui instruções no catálogo.</p>}</>}
      {sheet==='notifications'&&notifications}
      {sheet==='records'&&<><h3>Séries de {exercise.name}</h3>{completed.length?completed.map(set=><div className="workout-completed-set" key={set.setIndex}><span><strong>Série {set.setIndex+1} · {set.kind==='warmup'?'Aquecimento':'Trabalho'}</strong><br/>{set.value} {set.unit==='seconds'?'s':'repetições'} · {set.loadKg.toLocaleString('pt-BR')} kg{set.effort!==undefined&&` · Esforço ${set.effort}/10`}</span><button className="capture" disabled={saving} onClick={()=>void save({...session,restUntil:undefined,sets:session.sets.filter(item=>item!==set)})}>Desfazer série {set.setIndex+1}</button></div>):<p>Nenhuma série registrada neste exercício.</p>}</>}
      {sheet==='finish'&&<form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void save({...session,finishedAt:new Date().toISOString(),restUntil:undefined,pausedRestSeconds:undefined,fatigue:data.get('fatigue')?Number(data.get('fatigue')):undefined,soreness:data.get('soreness')?Number(data.get('soreness')):undefined});}}><h3>Finalizar treino</h3><p>{session.sets.length} de {total} séries registradas. Você pode encerrar um treino parcial.</p><fieldset disabled={saving} className="workout-session-review"><legend>Como foi o treino? (opcional)</legend><label>Cansaço, de 0 a 10<input name="fatigue" type="number" min={0} max={10}/></label><label>Dor muscular, de 0 a 10<input name="soreness" type="number" min={0} max={10}/></label><button className="primary" type="submit">Encerrar treino ({session.sets.length}/{total} séries)</button></fieldset></form>}
    </dialog>}
  </section>,document.body);
}
