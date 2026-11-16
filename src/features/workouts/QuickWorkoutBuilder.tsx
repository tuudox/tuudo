import { useState } from 'react';
import { ArrowLeft, Dumbbell, Play, Trash2 } from 'lucide-react';
import { ExercisePicker } from './ExercisePicker';
import type { PlannedExercise } from './workout-plan';
import type { LibraryExercise } from './exercise-library';
import {exerciseQuantityLabel} from './workout-units';

export function QuickWorkoutBuilder({onStart,onCancel}:{onStart:(exercises:PlannedExercise[])=>Promise<void>;onCancel:()=>void}){
  const [exercises,setExercises]=useState<PlannedExercise[]>([]),[showPicker,setShowPicker]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('');
  function add(exercise:LibraryExercise){setExercises(current=>current.length>=8||current.some(item=>item.name===exercise.name)?current:[...current,{name:exercise.name,focus:exercise.focus,sets:3,reps:/prancha|plank/i.test(exercise.name)?'30 s':'8–12',restSeconds:60}]);setShowPicker(false);}
  async function start(){if(!exercises.length){setError('Adicione ao menos um exercício para começar.');return;}setSaving(true);setError('');try{await onStart(exercises);}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível iniciar o treino.');}finally{setSaving(false);}}
  return <section className="panel quick-workout-builder" aria-labelledby="quick-workout-title"><header><span className="eyebrow">SESSÃO DE HOJE</span><h2 id="quick-workout-title">Treino avulso</h2><p>Escolha alguns exercícios para fazer agora. Esta sessão entra no seu histórico sem alterar suas fichas.</p></header>
    <div className="quick-workout-selection"><div className="quick-workout-selection-heading"><strong>Exercícios escolhidos</strong><span>{exercises.length}/8</span></div>{exercises.length?exercises.map((exercise,index)=><article key={`${exercise.name}-${index}`}><span className="quick-workout-number">{index+1}</span><div><strong>{exercise.name}</strong><small>{exercise.sets} séries · {exerciseQuantityLabel(exercise.reps)} · {exercise.restSeconds} s descanso</small></div><button type="button" aria-label={`Remover ${exercise.name}`} onClick={()=>setExercises(current=>current.filter((_,position)=>position!==index))}><Trash2 size={17}/></button></article>):<p>Nenhum exercício escolhido ainda.</p>}</div>
    <button type="button" className="capture quick-workout-add" disabled={saving||exercises.length>=8} aria-expanded={showPicker} onClick={()=>setShowPicker(value=>!value)}><Dumbbell size={17}/>{showPicker?'Fechar busca':'Buscar exercícios'}</button>
    {showPicker&&<div className="quick-workout-picker"><ExercisePicker disabled={saving} onChoose={add}/></div>}{error&&<p className="workout-error" role="alert">{error}</p>}
    <footer><button type="button" className="capture" disabled={saving} onClick={onCancel}><ArrowLeft size={16}/>Voltar</button><button type="button" className="primary" disabled={saving||!exercises.length} onClick={()=>void start()}><Play size={16}/>{saving?'Iniciando…':'Iniciar treino avulso'}</button></footer>
  </section>;
}
