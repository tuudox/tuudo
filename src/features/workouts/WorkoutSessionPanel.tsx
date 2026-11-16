import {WorkoutSetEntry} from './WorkoutSetEntry';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,Check,Clock3,Minus,MoreHorizontal,Pencil,Plus,Repeat2,Square} from 'lucide-react';
import {ExerciseVisual} from './ExerciseVisual';
import {customExercisesAsLibrary,findLibraryExercise,type LibraryExercise} from './exercise-library';
import {ExercisePicker} from './ExercisePicker';
import type { CustomExercise, PlannedExercise } from './workout-plan';
import {focusLabel} from './workout-plan';
import {completedSetUnit,exerciseQuantityLabel,isTimedExercise} from './workout-units';
import {recordWorkoutSet,previousWorkoutSet,remainingRest,replaceWorkoutExercise,updateWorkoutSet,type WorkoutSession} from './workout-session';

export function WorkoutSessionPanel({session,history,storageScope,onSave,onSaveReplacement,onFinished,onClose,onEditPlan,customExercises=[],progressionReadyExercises=[]}:{session:WorkoutSession;history:WorkoutSession[];storageScope:string;onSave:(session:WorkoutSession)=>Promise<void>;onSaveReplacement?:(session:WorkoutSession,targetIndex:number,previous:PlannedExercise)=>Promise<void>;onFinished?:()=>void;onClose?:()=>void;onEditPlan?:()=>void;customExercises?:CustomExercise[];progressionReadyExercises?:string[]}){
  const [now,setNow]=useState(()=>Date.now());
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const [enlargedImage,setEnlargedImage]=useState<{src:string;name:string}|null>(null);
  const [selected,setSelected]=useState(()=>session.activeExerciseIndex??Math.max(0,session.exercises.findIndex((exercise,index)=>session.sets.filter(set=>set.exerciseIndex===index).length<exercise.sets)));
  const [sheet,setSheet]=useState<'list'|'finish'|'records'|'replace'|null>(null);
  const [replacementTarget,setReplacementTarget]=useState<number|null>(null);
  const [editingSetIndex,setEditingSetIndex]=useState<number|null>(null);
  const panel=useRef<HTMLElement>(null);
  const content=useRef<HTMLDivElement>(null);
  const activeSetForm=useRef<HTMLFormElement|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const imageDialog=useRef<HTMLDialogElement>(null);
  const restAudio=useRef<AudioContext|null>(null);
  const alarmedRest=useRef<string|null>(null);
  useEffect(()=>{if(sheet&&dialog.current&&!dialog.current.open)dialog.current.showModal();},[sheet]);
  useEffect(()=>{if(enlargedImage&&imageDialog.current&&!imageDialog.current.open)imageDialog.current.showModal();},[enlargedImage]);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),500);const overflow=document.body.style.overflow;const rootOverscroll=document.documentElement.style.overscrollBehaviorY;document.body.style.overflow='hidden';document.documentElement.style.overscrollBehaviorY='none';panel.current?.focus({preventScroll:true});content.current?.scrollTo(0,0);return()=>{window.clearInterval(timer);document.body.style.overflow=overflow;document.documentElement.style.overscrollBehaviorY=rootOverscroll;};},[]);
  useEffect(()=>{if(session.restUntil||!('serviceWorker' in navigator))return;void navigator.serviceWorker.getRegistration().then(async registration=>{if(!registration)return;const notifications=await registration.getNotifications({tag:`tuudo-workout-${session.id}`});notifications.forEach(notification=>notification.close());}).catch(()=>{});},[session.id,session.restUntil]);
  useEffect(()=>()=>{void restAudio.current?.close();restAudio.current=null;},[]);
  const exerciseIndex=Math.min(selected,session.exercises.length-1),exercise=session.exercises[exerciseIndex];
  const rest=remainingRest(session.restUntil,now),paused=session.pausedRestSeconds!==undefined;
  const displayedRest=paused?session.pausedRestSeconds!:rest;
  const setIndex=Array.from({length:exercise.sets},(_,index)=>index).find(index=>!session.sets.some(set=>set.exerciseIndex===exerciseIndex&&set.setIndex===index));
  const nextIncompleteExercise=session.exercises.findIndex((item,index)=>index>exerciseIndex&&session.sets.filter(set=>set.exerciseIndex===index).length<item.sets);
  const previousIncompleteExercise=session.exercises.findIndex((item,index)=>index<exerciseIndex&&session.sets.filter(set=>set.exerciseIndex===index).length<item.sets);
  const hasNextExercise=nextIncompleteExercise>=0||previousIncompleteExercise>=0;
  const total=session.exercises.reduce((sum,item)=>sum+item.sets,0);
  const sessionProgress=total?Math.min(100,Math.round(session.sets.length/total*100)):0;
  const remainingExercises=session.exercises.filter((item,index)=>session.sets.filter(set=>set.exerciseIndex===index).length<item.sets).length;
  const titleParts=session.title.split(/\s*[—-]\s*/);
  const workoutLabel=/^[A-Z]$/i.test(titleParts[0])?`Treino ${titleParts[0].toLocaleUpperCase('pt-BR')}`:titleParts[0];
  const focusTitle=titleParts.slice(1).join(' — ')||focusLabel(exercise.focus);
  const nextExerciseIndex=nextIncompleteExercise>=0?nextIncompleteExercise:previousIncompleteExercise;
  const nextExercise=nextExerciseIndex>=0?session.exercises[nextExerciseIndex]:undefined;
  const lastSessionSet=previousWorkoutSet(history,session,exercise.name,0);
  const lastSessionDate=lastSessionSet?.completedAt?new Date(lastSessionSet.completedAt).toLocaleDateString('pt-BR',{day:'numeric',month:'short'}):undefined;
  const lastSessionSummary=lastSessionSet?`${lastSessionSet.loadKg.toLocaleString('pt-BR')} kg × ${lastSessionSet.value} ${isTimedExercise(exercise.reps)?'s':'rep'}`:'Ainda sem registro anterior';
  const completed=session.sets.filter(set=>set.exerciseIndex===exerciseIndex);
  const enlargedExercise=enlargedImage?customExercisesAsLibrary(customExercises).find(item=>item.name===enlargedImage.name)||findLibraryExercise(enlargedImage.name):undefined;
  const replacementExercise=replacementTarget===null?undefined:customExercisesAsLibrary(customExercises).find(item=>item.id===session.exercises[replacementTarget].customExerciseId)||findLibraryExercise(session.exercises[replacementTarget].name)||{id:session.exercises[replacementTarget].name,name:session.exercises[replacementTarget].name,focus:session.exercises[replacementTarget].focus,equipment:'',primary:focusLabel(session.exercises[replacementTarget].focus),secondary:'',instructions:[],category:'strength'};
  useEffect(()=>{content.current?.scrollTo(0,0);},[exerciseIndex]);
  const elapsed=Math.max(0,Math.floor((now-Date.parse(session.startedAt))/1000));
  const elapsedLabel=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  function prepareRestAlarm(){try{if(typeof window.AudioContext!=='function')return;const context=restAudio.current||(restAudio.current=new AudioContext());if(context.state==='suspended')void context.resume();}catch{/* O alarme do sistema continua disponível se o áudio não puder ser ativado. */}}
  const playRestAlarm=useCallback(()=>{
    try{
      const context=restAudio.current;
      if(context&&context.state==='running'){
        const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime;
        oscillator.type='sine';oscillator.frequency.value=880;gain.gain.setValueAtTime(0.0001,start);gain.gain.exponentialRampToValueAtTime(0.2,start+0.025);gain.gain.setValueAtTime(0.2,start+0.16);gain.gain.exponentialRampToValueAtTime(0.0001,start+0.22);gain.gain.setValueAtTime(0.0001,start+0.3);gain.gain.exponentialRampToValueAtTime(0.2,start+0.325);gain.gain.setValueAtTime(0.2,start+0.46);gain.gain.exponentialRampToValueAtTime(0.0001,start+0.53);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(start);oscillator.stop(start+0.55);
      }
    }catch{/* Vibração e notificação servem de alternativa ao som. */}
    try{navigator.vibrate?.([180,100,180]);}catch{/* Vibração não é suportada em todos os aparelhos. */}
    if(typeof Notification!=='undefined'&&Notification.permission==='granted'&&'serviceWorker' in navigator)void navigator.serviceWorker.ready.then(registration=>registration.showNotification('Seu descanso terminou',{body:'Quando estiver pronto, retome a próxima série no TUUDO.',tag:`tuudo-workout-${session.id}`,icon:'/icon-192.png',badge:'/icon-192.png'})).catch(()=>{});
  },[session.id]);
  useEffect(()=>{if(!session.restUntil||paused||rest>0)return;const key=`${session.id}:${session.restUntil}`;if(alarmedRest.current===key)return;alarmedRest.current=key;playRestAlarm();},[session.id,session.restUntil,paused,rest,playRestAlarm]);
  async function save(next:WorkoutSession){setSaving(true);setError('');try{await onSave(next);return true;}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar a série.');return false;}finally{setSaving(false);}}
  async function finish(next:WorkoutSession){if(await save(next))onFinished?.();}
  async function replaceExercise(targetIndex:number,replacement:LibraryExercise){
    try{const previous=session.exercises[targetIndex];const result=replaceWorkoutExercise(session,targetIndex,{name:replacement.name,focus:replacement.focus,sets:previous.sets,reps:previous.reps,restSeconds:previous.restSeconds,...(replacement.source==='user'?{customExerciseId:replacement.id}:{})});if(onSaveReplacement)await onSaveReplacement(result.session,targetIndex,previous);else if(!await save(result.session))return;setSelected(result.selectedIndex);setReplacementTarget(null);setSheet(null);}
    catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível trocar o exercício.');}
  }
  async function changeSeriesCount(targetExercise:PlannedExercise,targetIndex:number,delta:number){
    const nextCount=targetExercise.sets+delta;
    if(nextCount<1||nextCount>8)return;
    const removed=session.sets.find(set=>set.exerciseIndex===targetIndex&&set.setIndex>=nextCount);
    if(removed&&!window.confirm('A última série já foi registrada. Quer removê-la também do histórico deste treino?'))return;
    await save({...session,exercises:session.exercises.map((item,index)=>index===targetIndex?{...item,sets:nextCount}:item),sets:session.sets.filter(set=>set.exerciseIndex!==targetIndex||set.setIndex<nextCount)});
  }
  async function continueAfterRest(){
    const currentHasMore=session.sets.filter(set=>set.exerciseIndex===exerciseIndex).length<exercise.sets;
    const nextIndex=currentHasMore?exerciseIndex:nextIncompleteExercise>=0?nextIncompleteExercise:previousIncompleteExercise;
    if(nextIndex<0){if(await save({...session,restUntil:undefined,pausedRestSeconds:undefined})){setSheet('finish');}return;}
    if(await save({...session,restUntil:undefined,pausedRestSeconds:undefined,activeExerciseIndex:nextIndex}))setSelected(nextIndex);
  }
  async function adjustRest(seconds:number){
    if(session.restUntil!==undefined){await save({...session,restUntil:Math.max(Date.now(),session.restUntil+seconds*1000)});return;}
    if(paused)return;
    await save({...session,exercises:session.exercises.map((item,index)=>index===exerciseIndex?{...item,restSeconds:Math.max(15,Math.min(600,item.restSeconds+seconds))}:item)});
  }
  async function toggleRestPause(){
    if(paused){await save({...session,restUntil:Date.now()+displayedRest*1000,pausedRestSeconds:undefined});return;}
    if(session.restUntil!==undefined)await save({...session,pausedRestSeconds:remainingRest(session.restUntil,Date.now()),restUntil:undefined});
  }
  async function handleCompleteFor(targetExerciseIndex:number,targetSetIndex:number,event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSelected(targetExerciseIndex);
    prepareRestAlarm();
    const data=new FormData(event.currentTarget);
      const target=session.exercises[targetExerciseIndex];
      try{return await save(recordWorkoutSet(session,{exerciseIndex:targetExerciseIndex,setIndex:targetSetIndex,value:Number(data.get('value')),unit:completedSetUnit(target.reps),loadKg:Number(String(data.get('load')||'0').replace(',','.')),kind:data.get('kind')==='warmup'?'warmup':'work',effort:data.get('effort')?Number(data.get('effort')):undefined,rir:data.get('rir')!==null&&data.get('rir')!==''?Number(data.get('rir')):undefined}));}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível registrar a série.');return false;}
  }
  async function handleEditSet(targetExerciseIndex:number,setIndex:number,event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const original=session.sets.find(item=>item.exerciseIndex===targetExerciseIndex&&item.setIndex===setIndex);
    if(!original){setError('A série que você quer editar não foi encontrada.');return false;}
    try{
      const next=updateWorkoutSet(session,{exerciseIndex:targetExerciseIndex,setIndex,value:Number(data.get('value')),unit:completedSetUnit(session.exercises[targetExerciseIndex].reps),loadKg:Number(String(data.get('load')||'0').replace(',','.')),kind:data.get('kind')==='warmup'?'warmup':'work',effort:data.get('effort')?Number(data.get('effort')):undefined,rir:data.get('rir')!==null&&data.get('rir')!==''?Number(data.get('rir')):undefined});
      if(await save(next)){setEditingSetIndex(null);return true;}
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível corrigir a série.');}
    return false;
  }
  const seriesControls=(targetExercise:PlannedExercise,targetIndex:number)=><div className="workout-player-set-manager" aria-label="Séries planejadas"><button type="button" className="capture" aria-label="Excluir última série" title="Excluir última série" disabled={saving||targetExercise.sets<=1} onClick={()=>void changeSeriesCount(targetExercise,targetIndex,-1)}><Minus size={15}/></button><span>{targetExercise.sets} séries</span><button type="button" className="capture" aria-label="Adicionar série" title="Adicionar série" disabled={saving||targetExercise.sets>=8} onClick={()=>void changeSeriesCount(targetExercise,targetIndex,1)}><Plus size={15}/></button></div>;
  return createPortal(<section ref={panel} tabIndex={-1} className="workout-player" aria-labelledby="session-title">
    <header className="workout-player-head"><button aria-label="Voltar à área de treinos" className="capture workout-player-list-button workout-player-back-button" onClick={onClose}><ArrowLeft size={19}/></button><div><small>SESSÃO EM ANDAMENTO</small><h3 id="session-title">{workoutLabel}</h3></div><span className="capture workout-player-icon-button" aria-label={`Duração do treino ${elapsedLabel}`}><Clock3 size={17}/><span>{elapsedLabel}</span></span><button type="button" aria-label="Encerrar treino agora" title="Encerrar treino agora" className="capture workout-player-stop-button" disabled={saving} onClick={()=>setSheet('finish')}><Square size={18}/></button><button aria-label="Mais opções da sessão" className="capture workout-player-options-button" onClick={()=>setSheet('list')}><MoreHorizontal size={20}/></button></header>
    <div className="workout-player-session-progress" aria-label={`Progresso do treino: ${sessionProgress}%`}><div><strong>{exerciseIndex+1} de {session.exercises.length} exercícios <span>· {focusTitle}</span></strong><span>{sessionProgress}%</span></div><div className="workout-player-session-progress-track"><i style={{width:`${sessionProgress}%`}}/></div></div>
    <div className="workout-player-session-intro"><h2>{focusTitle}</h2><p>A sequência da sua ficha {titleParts[0]}, sem misturar outros treinos.</p><div className="workout-player-session-chips"><span>{remainingExercises} exercício(s) restante(s)</span><span className="accent">{session.sets.length} série(s) concluída(s)</span></div></div>
    <div ref={content} className="workout-player-content workout-player-exercise-list-full">
      {error&&<p role="alert" className="workout-error">{error}</p>}
      {session.exercises.map((item,targetIndex)=>{
        if(targetIndex!==exerciseIndex)return null;
        const itemSets=session.sets.filter(set=>set.exerciseIndex===targetIndex);
        return <article className={`workout-player-exercise-card${targetIndex===exerciseIndex?' active':''}`} key={`${item.name}-${targetIndex}`}>
          <header className="workout-player-card-head"><span className="workout-player-card-number">{String(targetIndex+1).padStart(2,'0')}</span><div><h4>{item.name}</h4><small>{focusLabel(item.focus)} · {item.sets} séries × {exerciseQuantityLabel(item.reps)} · {item.restSeconds} s de descanso</small></div>{itemSets.length<item.sets&&<button type="button" className="workout-player-replace-trigger" aria-label={`Trocar exercício ${item.name}`} title="Trocar por exercício semelhante" disabled={saving||session.exercises.length>=24&&itemSets.length>0} onClick={()=>{setSelected(targetIndex);setReplacementTarget(targetIndex);setSheet('replace');}}><Repeat2 size={17}/></button>}</header>
          <ExerciseVisual key={item.name} name={item.name} focus={item.focus} customExercises={customExercises} customExerciseId={item.customExerciseId} onExpand={(src,name)=>setEnlargedImage({src,name})}/>
          {progressionReadyExercises.includes(item.name)&&<p className="workout-progression-session-note" role="status">Você alcançou o topo das repetições em dois treinos. Se a execução estiver confortável, considere aumentar a carga gradualmente na próxima sessão.</p>}
          <div className="workout-player-previous-session"><span>ÚLTIMA VEZ{lastSessionDate&&<strong> · {lastSessionDate}</strong>}</span><b>{lastSessionSummary}</b></div>
          <div className="workout-player-set-table"><div className="workout-player-set-labels"><span>Série</span><span>Carga · reps · RIR</span><span>Status</span></div>
            {Array.from({length:item.sets},(_,targetSetIndex)=>{
              const saved=session.sets.find(set=>set.exerciseIndex===targetIndex&&set.setIndex===targetSetIndex);
              const last=previousWorkoutSet(history,session,item.name,targetSetIndex);
              const timed=isTimedExercise(item.reps),previousValue=last?`${last.value} ${timed?'s':'rep'} × ${last.loadKg.toLocaleString('pt-BR')} kg`:'—';
              return <div className={`workout-player-set-row${saved?' completed':''}${!saved&&targetSetIndex===setIndex?' active':''}`} key={targetSetIndex}>
                <span className="workout-player-set-index">{targetSetIndex+1}</span><span className="workout-player-set-previous" aria-hidden="true">{previousValue}</span>
                {saved?<><span className="workout-player-set-saved" title={[saved.effort===undefined?undefined:`RPE ${saved.effort}/10`,saved.rir===undefined?undefined:`RIR ${saved.rir}`].filter(Boolean).join(' · ')||undefined}>{saved.loadKg.toLocaleString('pt-BR')} kg · {saved.value} {timed?'s':'rep'}{saved.rir!==undefined?` · RIR ${saved.rir}`:''}{saved.effort!==undefined?` · RPE ${saved.effort}/10`:''}</span><button className="workout-player-set-check completed" aria-label={`Série ${targetSetIndex+1} concluída`} onClick={()=>{setSelected(targetIndex);setEditingSetIndex(null);setSheet('records');}}><Check size={16}/></button></>:<WorkoutSetEntry compact key={`${targetIndex}-${targetSetIndex}`} formRef={targetSetIndex===setIndex?(node=>{activeSetForm.current=node;}):undefined} storageKey={`tuudo.workout.draft.${storageScope}.${session.id}.${targetIndex}.${targetSetIndex}`} previous={last||(item.loadKg!==undefined?{exerciseIndex:targetIndex,setIndex:targetSetIndex,value:0,unit:completedSetUnit(item.reps),loadKg:item.loadKg,completedAt:session.startedAt}:undefined)} timed={timed} index={targetSetIndex} disabled={saving||paused||rest>0} onComplete={event=>handleCompleteFor(targetIndex,targetSetIndex,event)}/>}
              </div>;
            })}
          </div>
          <details className="workout-player-series-edit"><summary>Editar séries planejadas</summary>{seriesControls(item,targetIndex)}</details>
        </article>;
      })}
      {nextExercise&&<div className="workout-player-next"><span>↗</span><div><small>Próximo exercício</small><strong>{nextExercise.name}</strong></div><em>{nextExercise.sets} × {exerciseQuantityLabel(nextExercise.reps)}</em></div>}
    </div>
    <footer className="workout-player-dock">{(setIndex!==undefined||session.restUntil!==undefined||paused)&&<section className="workout-player-rest" aria-label="Descanso entre séries"><div><span className="workout-player-rest-title">DESCANSO · próxima série</span><strong role="timer" aria-label="Descanso restante">{Math.floor((session.restUntil!==undefined||paused?displayedRest:exercise.restSeconds)/60)}:{String((session.restUntil!==undefined||paused?displayedRest:exercise.restSeconds)%60).padStart(2,'0')}</strong></div><div className="workout-player-rest-actions"><button className="capture" aria-label="Diminuir descanso em 15 segundos" disabled={paused} onClick={()=>void adjustRest(-15)}>−15 s</button><button className="capture" aria-label="Aumentar descanso em 15 segundos" disabled={paused} onClick={()=>void adjustRest(15)}>+15 s</button>{(session.restUntil!==undefined||paused)&&<><button className="capture" aria-label={paused?'Retomar descanso':'Pausar descanso'} onClick={()=>void toggleRestPause()}>{paused?'Retomar':'Pausar'}</button><button className="capture" onClick={()=>void continueAfterRest()}>Pular</button></>}</div></section>}
      <button className="primary workout-player-finish" disabled={saving||paused||rest>0} onClick={()=>{if(setIndex!==undefined){activeSetForm.current?.requestSubmit();return;}if(hasNextExercise){void continueAfterRest();return;}setSheet('finish');}}>{setIndex!==undefined?<>✓ &nbsp; Concluir série {setIndex+1}</>:hasNextExercise?'Próximo exercício':'Finalizar treino'}</button><div className="workout-player-dock-note">Seu treino é salvo automaticamente · {session.sets.length}/{total} séries</div></footer>
    {sheet&&<dialog ref={dialog} className={`workout-player-sheet${sheet==='finish'?' workout-finish-sheet':''}`} aria-label={sheet==='finish'?'Encerrar treino':sheet==='records'?'Séries salvas':sheet==='replace'?'Trocar exercício':'Lista de exercícios'} onCancel={event=>{event.preventDefault();setSheet(null);setReplacementTarget(null);}}><button autoFocus className="capture workout-sheet-close" onClick={()=>{setSheet(null);setReplacementTarget(null);}}>Voltar ao exercício</button>
      {sheet==='list'&&<><h3>Lista de exercícios</h3><div className="workout-player-exercise-list">{session.exercises.map((item,index)=>{const done=session.sets.filter(set=>set.exerciseIndex===index).length,active=index===exerciseIndex;const itemLibrary=customExercisesAsLibrary(customExercises).find(exercise=>exercise.id===item.customExerciseId)||findLibraryExercise(item.name);return <button className="workout-player-exercise-row" aria-current={active?'step':undefined} key={index} onClick={()=>void save({...session,activeExerciseIndex:index}).then(saved=>{if(saved){setSelected(index);setSheet(null);}})}><span className="workout-player-thumb">{itemLibrary?.hasImages!==false&&itemLibrary?<img src={`/exercises/${itemLibrary.id}/0.jpg`} alt=""/>:<span aria-hidden="true">{index+1}</span>}</span><span className="workout-player-row-copy"><span className={`workout-player-badge ${active?'active':done===item.sets?'complete':''}`}>{active?'Em execução':done===item.sets?'Concluído':index===Math.max(0,session.exercises.findIndex((entry,at)=>session.sets.filter(set=>set.exerciseIndex===at).length<entry.sets))?'Próximo':''}</span><strong>{item.name}</strong><small>{item.sets} séries · {exerciseQuantityLabel(item.reps)}</small></span><span className="workout-player-check" aria-label={`${done} de ${item.sets} séries`}>{done===item.sets?'✓':`${done}/${item.sets}`}</span></button>;})}</div>{onEditPlan&&<div className="workout-player-edit-plan"><button type="button" className="capture" onClick={()=>{setSheet(null);onEditPlan();}}>Editar ficha</button><small>A edição será salva na ficha. O treino atual continua como está.</small></div>}</>}
      {sheet==='replace'&&replacementTarget!==null&&replacementExercise&&<><h3>Trocar exercício</h3><p>Substituindo {replacementExercise.name}: as sugestões priorizam {replacementExercise.primary} como músculo principal. As séries que já concluiu ficam no treino.</p><ExercisePicker customExercises={customExercises} similarTo={replacementExercise} onChoose={exercise=>void replaceExercise(replacementTarget,exercise)}/></>}
      {sheet==='records'&&<><h3>Séries de {exercise.name}</h3>{completed.length?completed.map(set=><div className={`workout-completed-set${editingSetIndex===set.setIndex?' editing':''}`} key={set.setIndex}>{editingSetIndex===set.setIndex?<WorkoutSetEntry key={`edit-${session.id}-${exerciseIndex}-${set.setIndex}-${set.completedAt}`} storageKey={`tuudo.workout.edit.${storageScope}.${session.id}.${exerciseIndex}.${set.setIndex}.${set.completedAt}`} previous={set} timed={completedSetUnit(exercise.reps)==='seconds'} index={set.setIndex} disabled={saving} onComplete={event=>handleEditSet(exerciseIndex,set.setIndex,event)}/>:<><span><strong>Série {set.setIndex+1} · {set.kind==='warmup'?'Aquecimento':'Trabalho'}</strong><br/>{set.value} {completedSetUnit(exercise.reps)==='seconds'?'s':'repetições'} · {set.loadKg.toLocaleString('pt-BR')} kg{set.rir!==undefined&&` · RIR ${set.rir}`}{set.effort!==undefined&&` · Esforço ${set.effort}/10`}</span><div className="workout-completed-set-actions"><button className="capture" disabled={saving} onClick={()=>{setError('');setEditingSetIndex(set.setIndex);}}><Pencil size={15}/>Editar</button><button className="capture" disabled={saving} onClick={()=>void save({...session,restUntil:undefined,sets:session.sets.filter(item=>item!==set)})}>Desfazer série {set.setIndex+1}</button></div></>}</div>):<p>Nenhuma série registrada neste exercício.</p>}</>}
      {sheet==='finish'&&<form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void finish({...session,finishedAt:new Date().toISOString(),restUntil:undefined,pausedRestSeconds:undefined,fatigue:data.get('fatigue')?Number(data.get('fatigue')):undefined,soreness:data.get('soreness')?Number(data.get('soreness')):undefined});}}><h3>Encerrar treino</h3><p>{session.sets.length} de {total} séries registradas. As séries concluídas serão salvas, mesmo com exercícios pendentes.</p><fieldset disabled={saving} className="workout-session-review"><legend>Como foi o treino? <span>(opcional)</span></legend><label>Cansaço (0–10)<input name="fatigue" type="number" min={0} max={10} inputMode="numeric"/></label><label>Dor muscular (0–10)<input name="soreness" type="number" min={0} max={10} inputMode="numeric"/></label><button className="primary" type="submit">Encerrar treino ({session.sets.length}/{total} séries)</button></fieldset></form>}
    </dialog>}
    {enlargedImage&&<dialog ref={imageDialog} className="workout-image-dialog" aria-label={`Imagem ampliada: ${enlargedImage.name}`} onCancel={event=>{event.preventDefault();setEnlargedImage(null);}} onClick={event=>{if(event.target===event.currentTarget)setEnlargedImage(null);}}><button className="workout-image-close" aria-label="Fechar imagem" onClick={()=>setEnlargedImage(null)}>×</button><img src={enlargedImage.src} alt={`Demonstração de ${enlargedImage.name}`}/><div className="workout-image-description"><h3>Como executar: {enlargedImage.name}</h3>{enlargedExercise?.instructions.length?<ol>{enlargedExercise.instructions.map((step,index)=><li key={index}>{step}</li>)}</ol>:<p>Não há instruções disponíveis para este exercício.</p>}</div></dialog>}
  </section>,document.body);
}
