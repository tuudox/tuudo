import {useState} from 'react';
import {findLibraryExercise} from './exercise-library';
import {BodyMap} from './BodyMap';
import {focusLabel,type WorkoutFocus} from './workout-plan';

export function ExerciseVisual({name,focus}:{name:string;focus:WorkoutFocus}){
  const exercise=findLibraryExercise(name);
  const [failed,setFailed]=useState(false);
  return <div className="workout-execution-visual">
    {exercise&&exercise.hasImages!==false&&!failed?<div className="workout-execution-frames">{[0,1].map(frame=><img key={frame} src={`/exercises/${exercise.id}/${frame}.jpg`} alt={`${name} — posição ${frame+1}`} onError={()=>setFailed(true)}/>)}</div>:<div className="workout-execution-fallback"><BodyMap values={{[focus]:1}} back={focus==='back'||focus==='glutes'}/><p>{focusLabel(focus)}<small>{failed?'Imagem indisponível neste aparelho.':'Este exercício ainda não tem foto de execução.'}</small></p></div>}
    <span>{exercise?.primary||focusLabel(focus)}{exercise?.secondary&&exercise.secondary!=='Nenhum destacado no catálogo'?` · ${exercise.secondary}`:''}</span>
  </div>;
}
