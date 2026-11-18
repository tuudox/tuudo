import {useEffect,useState} from 'react';
import {customExercisesAsLibrary,findLibraryExercise,loadExerciseLibrary,type LibraryExercise} from './exercise-library';
import {Dumbbell} from 'lucide-react';
import {focusLabel,type CustomExercise,type WorkoutFocus} from './workout-plan';

export function ExerciseVisual({name,focus,compact=false,onExpand,customExercises=[],customExerciseId}:{name:string;focus:WorkoutFocus;compact?:boolean;onExpand?:(src:string,name:string)=>void;customExercises?:CustomExercise[];customExerciseId?:string}){
  const exercise:LibraryExercise|undefined=customExercisesAsLibrary(customExercises).find(item=>item.id===customExerciseId)||findLibraryExercise(name);
  const [failed,setFailed]=useState(false);
  const [libraryReady,setLibraryReady]=useState(false);
  useEffect(()=>{let active=true;void loadExerciseLibrary().then(()=>{if(active)setLibraryReady(true);});return()=>{active=false;};},[]);
  const customImage=exercise?.imageDataUrl&&!failed?exercise.imageDataUrl:undefined;
  const imageButton=(src:string,alt:string)=><button type="button" className="workout-execution-image-button" aria-label={`Ver orientações de ${name}`} onClick={()=>onExpand?.(src,name)}><img src={src} alt={alt} onError={()=>setFailed(true)}/></button>;
  if(compact){
    if(customImage)return <button type="button" className="workout-execution-visual workout-execution-visual-compact" aria-label={`Ampliar imagem de ${name}`} onClick={()=>onExpand?.(customImage,name)}><img src={customImage} alt=""/></button>;
    if(!libraryReady||!exercise||exercise.hasImages===false||failed)return null;
    const src=`/exercises/${exercise.id}/0.jpg`;
    return <button type="button" className="workout-execution-visual workout-execution-visual-compact" aria-label={`Ampliar imagem de ${name}`} onClick={()=>onExpand?.(src,name)}><img src={src} alt="" onError={()=>setFailed(true)}/></button>;
  }
  return <div className="workout-execution-visual">
    {customImage?<div className="workout-execution-frames"><figure>{imageButton(customImage,`Foto de ${name}`)}<figcaption>Foto cadastrada</figcaption></figure></div>:exercise&&exercise.hasImages!==false&&!failed?<div className="workout-execution-frames">{[0,1].map(frame=><figure key={frame}>{imageButton(`/exercises/${exercise.id}/${frame}.jpg`,`${name} — ${frame===0?'posição inicial':'movimento'}`)}<figcaption>{frame===0?'Início':'Movimento'}</figcaption></figure>)}</div>:<div className="workout-execution-fallback"><Dumbbell size={30}/><p>{focusLabel(focus)}<small>{failed?'A foto não carregou neste aparelho.':libraryReady?'Sem foto de demonstração para este exercício.':'Carregando informações do exercício…'}</small></p></div>}
    <span>{exercise?.primary||focusLabel(focus)}{exercise?.secondary&&exercise.secondary!=='Nenhum destacado no catálogo'?` · ${exercise.secondary}`:''}</span>
  </div>;
}
