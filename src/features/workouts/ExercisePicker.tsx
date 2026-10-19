import {useState} from 'react';
import {filterExercises,type LibraryExercise} from './exercise-library';
import {workoutFocusAreas} from './workout-plan';
export function ExercisePicker({onChoose,disabled=false}:{onChoose:(exercise:LibraryExercise)=>void;disabled?:boolean}){
  const [query,setQuery]=useState(''),[focus,setFocus]=useState('');
  const matches=filterExercises(query,focus);
  return <div className="exercise-picker"><label>Buscar para escolher<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Nome, músculo ou equipamento" disabled={disabled}/></label><label>Filtrar região<select value={focus} onChange={event=>setFocus(event.target.value)} disabled={disabled}><option value="">Todas as regiões</option>{workoutFocusAreas.map(area=><option key={area.value} value={area.value}>{area.label}</option>)}</select></label><p>{matches.length} encontrados. Mostrando até 20; refine a busca para escolher.</p><div className="exercise-picker-results">{matches.slice(0,20).map(exercise=><button key={exercise.id} type="button" className="capture" disabled={disabled} onClick={()=>onChoose(exercise)}>{exercise.name}<small>{exercise.primary} · {exercise.equipment}</small></button>)}</div></div>;
}
