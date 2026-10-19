import {WorkoutSetEntry} from './WorkoutSetEntry';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Clock3,ListChecks,Minus,Plus} from 'lucide-react';
import {ExerciseVisual} from './ExerciseVisual';
import {findLibraryExercise} from './exercise-library';
import {recordWorkoutSet,previousWorkoutSet,remainingRest,type WorkoutSession} from './workout-session';

export function WorkoutSessionPanel({session,history,storageScope,onSave,notifications}:{session:WorkoutSession;history:WorkoutSession[];storageScope:string;onSave:(session:WorkoutSession)=>Promise<void>;notifications?:ReactNode}){
  const [now,setNow]=useState(()=>Date.now());
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const [selected,setSelected]=useState(()=>Math.max(0,session.exercises.findIndex((exercise,index)=>session.sets.filter(set=>set.exerciseIndex===index).length<exercise.sets)));
  const [sheet,setSheet]=useState<'list'|'instructions'|'notifications'|'finish'|'records'|'rest'|null>(()=>session.restUntil!==undefined||session.pausedRestSeconds!==undefined?'rest':null);
  const panel=useRef<HTMLElement>(null);
  const content=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(sheet&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[sheet]);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),500);const overflow=document.body.style.overflow;document.body.style.overflow='hidden';panel.current?.focus({preventScroll:true});content.current?.scrollTo(0,0);return()=>{window.clearInterval(timer);document.body.style.overflow=overflow;};},[]);
  useEffect(()=>{if(session.restUntil||!('serviceWorker' in navigator))return;void navigator.serviceWorker.getRegistration().then(async registration=>{if(!registration)return;const notifications=await registration.getNotifications({tag:`tuudo-workout-${session.id}`});notifications.forEach(notification=>notification.close());}).catch(()=>{});},[session.id,session.restUntil]);
  const exerciseIndex=Math.min(selected,session.exercises.length-1),exercise=session.exercises[exerciseIndex];
  const rest=remainingRest(session.restUntil,now),paused=session.pausedRestSeconds!==undefined;
  const displayedRest=paused?session.pausedRestSeconds!:rest;
  const setIndex=Array.from({length:exercise.sets},(_,index)=>index).find(index=>!session.sets.some(set=>set.exerciseIndex===exerciseIndex&&set.setIndex===index));
  const total=session.exercises.reduce((sum,item)=>sum+item.sets,0);
  const completed=session.sets.filter(set=>set.exerciseIndex===exerciseIndex);
  const previous=setIndex!==undefined?previousWorkoutSet(history,session,exercise.name,setIndex):undefined;
  const library=findLibraryExercise(exercise.name);
  useEffect(()=>{content.current?.scrollTo(0,0);},[exerciseIndex]);
  const elapsed=Math.max(0,Math.floor((now-Date.parse(session.startedAt))/1000));
  const elapsedLabel=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  const volume=session.sets.reduce((sum,set)=>sum+(set.unit==='reps'?set.loadKg*set.value:0),0);
  async function save(next:WorkoutSession){setSaving(true);setError('');try{await onSave(next);return true;}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar a série.');return false;}finally{setSaving(false);}}
  async function changeSeriesCount(delta:number){
    const nextCount=exercise.sets+delta;
    if(nextCount<1||nextCount>8)return;
    const removed=session.sets.find(set=>set.exerciseIndex===exerciseIndex&&set.setIndex>=nextCount);
    if(removed&&!window.confirm('A última série já foi registrada. Quer removê-la também do histórico deste treino?'))return;
    await save({...session,exercises:session.exercises.map((item,index)=>index===exerciseIndex?{...item,sets:nextCount}:item),sets:session.sets.filter(set=>set.exerciseIndex!==exerciseIndex||set.setIndex<nextCount)});
  }
  async function continueAfterRest(){
    if(!await save({...session,restUntil:undefined,pausedRestSeconds:undefined}))return;
    if(setIndex===undefined){if(exerciseIndex<session.exercises.length-1)setSelected(exerciseIndex+1);else{setSheet('finish');return;}}
    setSheet(null);
  }
  async function handleComplete(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(setIndex===undefined)return false;
    const data=new FormData(event.currentTarget);
    try{const saved=await save(recordWorkoutSet(session,{exerciseIndex,setIndex,value:Number(data.get('value')),unit:data.get('unit') as 'reps'|'seconds',loadKg:Number(String(data.get('load')||'0').replace(',','.')),kind:data.get('kind') as 'work'|'warmup',effort:data.get('effort')?Number(data.get('effort')):undefined}));if(saved&&exercise.restSeconds>0)setSheet('rest');return saved;}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível registrar a série.');return false;}
  }
  const seriesControls=<div className="workout-player-set-manager" aria-label="Séries planejadas"><button type="button" className="capture" aria-label="Excluir última série" title="Excluir última série" disabled={saving||exercise.sets<=1} onClick={()=>void changeSeriesCount(-1)}><Minus size={15}/></button><span>{exercise.sets} séries</span><button type="button" className="capture" aria-label="Adicionar série" title="Adicionar série" disabled={saving||exercise.sets>=8} onClick={()=>void changeSeriesCount(1)}><Plus size={15}/></button></div>;
  return createPortal(<section ref={panel} tabIndex={-1} className="workout-player" aria-labelledby="session-title">
    <header className="workout-player-head"><button aria-label="Abrir lista de exercícios" className="capture workout-player-list-button" onClick={()=>setSheet('list')}><ListChecks size={19}/><span>{session.exercises.length}</span></button><div><h3 id="session-title">{session.title}</h3><small>{session.sets.length}/{total} séries salvas</small></div><button aria-label="Avisos do treino" className="capture workout-player-icon-button" onClick={()=>setSheet('notifications')}><Clock3 size={19}/></button><button className="primary" onClick={()=>setSheet('finish')}>Finalizar</button></header>
    <div className="workout-player-stats" aria-label="Resumo do treino"><div><small>Duração</small><strong>{elapsedLabel}</strong></div><div><small>Volume</small><strong>{volume.toLocaleString('pt-BR')} kg</strong></div><div><small>Séries</small><strong>{session.sets.length}</strong></div></div>
    <div ref={content} className="workout-player-content">
      <div className="workout-player-exercise"><h4>{exercise.name}</h4><span>{exercise.sets} séries × {exercise.reps} · {exercise.restSeconds} s de descanso</span></div>
      <ExerciseVisual key={exercise.name} name={exercise.name} focus={exercise.focus}/>
      <div className="workout-player-tools"><button className="capture" onClick={()=>setSheet('instructions')}>Como executar</button><button className="capture" onClick={()=>setSheet('records')}>Séries salvas ({completed.length}/{exercise.sets})</button></div>
      {error&&<p role="alert" className="workout-error">{error}</p>}
      {setIndex!==undefined?<WorkoutSetEntry key={`${exerciseIndex}-${setIndex}`} storageKey={`tuudo.workout.draft.${storageScope}.${session.id}.${exerciseIndex}.${setIndex}`} previous={previous||(exercise.loadKg!==undefined?{exerciseIndex,setIndex,value:0,unit:/\bs\b|segundo/i.test(exercise.reps)?'seconds':'reps',loadKg:exercise.loadKg,completedAt:session.startedAt}:undefined)} timed={/\bs\b|segundo/i.test(exercise.reps)} index={setIndex} disabled={saving||paused} onComplete={handleComplete} tools={seriesControls}/>:<><div className="workout-player-done"><strong>Exercício concluído!</strong><p>{completed.length} séries salvas.</p></div>{seriesControls}</>}
    </div>
    <footer className="workout-player-nav"><button className="capture" disabled={exerciseIndex===0||saving} onClick={()=>setSelected(index=>index-1)}>Anterior</button><span>{exerciseIndex+1}/{session.exercises.length}</span>{exerciseIndex<session.exercises.length-1?<button className="primary" disabled={saving} onClick={()=>setSelected(index=>index+1)}>Próximo exercício</button>:<button className="primary" onClick={()=>setSheet('finish')}>Concluir treino</button>}</footer>
    {sheet&&<dialog ref={dialog} className={`workout-player-sheet${sheet==='rest'?' workout-rest-sheet':''}`} aria-label={sheet==='finish'?'Finalizar treino':sheet==='notifications'?'Avisos de descanso':sheet==='records'?'Séries salvas':sheet==='list'?'Lista de exercícios':sheet==='rest'?'Descanso entre séries':'Como executar'} onCancel={event=>{event.preventDefault();if(sheet!=='rest')setSheet(null);}}>{sheet!=='rest'&&<button autoFocus className="capture workout-sheet-close" onClick={()=>setSheet(null)}>Voltar ao exercício</button>}
      {sheet==='rest'&&<><span className="workout-rest-eyebrow"><Clock3 size={16}/> Pausa do treino</span><h3>Descanse antes da próxima série</h3><p>{exercise.name}{setIndex!==undefined?` · Série ${setIndex+1} a seguir`:exerciseIndex<session.exercises.length-1?' · Próximo exercício':''}</p><strong className="workout-rest-countdown" role="timer" aria-label="Descanso restante">{Math.floor(displayedRest/60)}:{String(displayedRest%60).padStart(2,'0')}</strong><span className="workout-rest-status">{paused?'Descanso pausado':rest?'Tempo para recuperar':'Pronto para continuar'}</span><div className="workout-rest-actions"><button className="capture" aria-label={paused?'Retomar descanso':'Pausar descanso'} onClick={()=>void save(paused?{...session,restUntil:Date.now()+displayedRest*1000,pausedRestSeconds:undefined}:{...session,pausedRestSeconds:remainingRest(session.restUntil,Date.now()),restUntil:undefined})}>{paused?'Retomar':'Pausar'}</button><button className="capture" aria-label="Adicionar 30 segundos ao descanso" disabled={paused} onClick={()=>void save({...session,restUntil:Math.max(Date.now(),session.restUntil||0)+30000})}>+30 s</button></div><button autoFocus className="primary workout-rest-continue" onClick={()=>void continueAfterRest()}>{setIndex!==undefined?`Iniciar série ${setIndex+1}`:exerciseIndex<session.exercises.length-1?'Próximo exercício':'Finalizar treino'}</button></>}
      {sheet==='list'&&<><h3>Lista de exercícios</h3><div className="workout-player-exercise-list">{session.exercises.map((item,index)=>{const done=session.sets.filter(set=>set.exerciseIndex===index).length,active=index===exerciseIndex;const itemLibrary=findLibraryExercise(item.name);return <button className="workout-player-exercise-row" aria-current={active?'step':undefined} key={index} onClick={()=>{setSelected(index);setSheet(null);}}><span className="workout-player-thumb">{itemLibrary?.hasImages!==false&&itemLibrary?<img src={`/exercises/${itemLibrary.id}/0.jpg`} alt=""/>:<span aria-hidden="true">{index+1}</span>}</span><span className="workout-player-row-copy"><span className={`workout-player-badge ${active?'active':done===item.sets?'complete':''}`}>{active?'Em execução':done===item.sets?'Concluído':index===Math.max(0,session.exercises.findIndex((entry,at)=>session.sets.filter(set=>set.exerciseIndex===at).length<entry.sets))?'Próximo':''}</span><strong>{item.name}</strong><small>{item.sets} séries · {item.reps} reps</small></span><span className="workout-player-check" aria-label={`${done} de ${item.sets} séries`}>{done===item.sets?'✓':`${done}/${item.sets}`}</span></button>;})}</div></>}
      {sheet==='instructions'&&<><h3>{exercise.name}</h3>{library?<><p>{library.equipment} · {library.primary}</p><ol>{library.instructions.map(step=><li key={step}>{step}</li>)}</ol></>:<p>Este exercício personalizado não possui instruções no catálogo.</p>}</>}
      {sheet==='notifications'&&notifications}
      {sheet==='records'&&<><h3>Séries de {exercise.name}</h3>{completed.length?completed.map(set=><div className="workout-completed-set" key={set.setIndex}><span><strong>Série {set.setIndex+1} · {set.kind==='warmup'?'Aquecimento':'Trabalho'}</strong><br/>{set.value} {set.unit==='seconds'?'s':'repetições'} · {set.loadKg.toLocaleString('pt-BR')} kg{set.effort!==undefined&&` · Esforço ${set.effort}/10`}</span><button className="capture" disabled={saving} onClick={()=>void save({...session,restUntil:undefined,sets:session.sets.filter(item=>item!==set)})}>Desfazer série {set.setIndex+1}</button></div>):<p>Nenhuma série registrada neste exercício.</p>}</>}
      {sheet==='finish'&&<form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void save({...session,finishedAt:new Date().toISOString(),restUntil:undefined,pausedRestSeconds:undefined,fatigue:data.get('fatigue')?Number(data.get('fatigue')):undefined,soreness:data.get('soreness')?Number(data.get('soreness')):undefined});}}><h3>Finalizar treino</h3><p>{session.sets.length} de {total} séries registradas. Você pode encerrar um treino parcial.</p><fieldset disabled={saving} className="workout-session-review"><legend>Como foi o treino? (opcional)</legend><label>Cansaço, de 0 a 10<input name="fatigue" type="number" min={0} max={10}/></label><label>Dor muscular, de 0 a 10<input name="soreness" type="number" min={0} max={10}/></label><button className="primary" type="submit">Encerrar treino ({session.sets.length}/{total} séries)</button></fieldset></form>}
    </dialog>}
  </section>,document.body);
}
