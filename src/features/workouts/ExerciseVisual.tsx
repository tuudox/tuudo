import {useState} from 'react';
import {findLibraryExercise} from './exercise-library';
import {Dumbbell} from 'lucide-react';
import {focusLabel,type WorkoutFocus} from './workout-plan';

export function ExerciseVisual({name,focus}:{name:string;focus:WorkoutFocus}){
  const exercise=findLibraryExercise(name);
  const [failed,setFailed]=useState(false);
  return <div className="workout-execution-visual">
    {exercise&&exercise.hasImages!==false&&!failed?<div className="workout-execution-frames">{[0,1].map(frame=><figure key={frame}><img src={`/exercises/${exercise.id}/${frame}.jpg`} alt={`${name} — ${frame===0?'posição inicial':'movimento'}`} onError={()=>setFailed(true)}/><figcaption>{frame===0?'Início':'Movimento'}</figcaption></figure>)}</div>:<div className="workout-execution-fallback"><Dumbbell size={30}/><p>{focusLabel(focus)}<small>{failed?'A foto não carregou neste aparelho.':'Sem foto de demonstração para este exercício.'}</small></p></div>}
    <span>{exercise?.primary||focusLabel(focus)}{exercise?.secondary&&exercise.secondary!=='Nenhum destacado no catálogo'?` · ${exercise.secondary}`:''}</span>
  </div>;
}
