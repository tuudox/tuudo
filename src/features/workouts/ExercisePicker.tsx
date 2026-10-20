import {useMemo,useState} from 'react';
import {Dumbbell,Search} from 'lucide-react';
import {exerciseLibrary,filterExercises,findSimilarExercises,exerciseEquipmentGroup,type LibraryExercise} from './exercise-library';

const priorityMuscles=['Peitoral','Dorsais','Região média das costas','Quadríceps','Posteriores da coxa','Glúteos','Ombros','Trapézio','Bíceps','Tríceps','Panturrilhas','Abdômen'];
function ExerciseCard({exercise,onChoose,disabled,actionLabel}:{exercise:LibraryExercise;onChoose:(exercise:LibraryExercise)=>void;disabled:boolean;actionLabel:string}){
  const [imageFailed,setImageFailed]=useState(false);
  const hasImage=exercise.hasImages!==false&&!imageFailed;
  const description=exercise.instructions[0];
  return <article className="exercise-picker-card">
    <div className="exercise-picker-card-main">
      {hasImage?<img className="exercise-picker-card-image" src={`/exercises/${exercise.id}/0.jpg`} alt={`Demonstração de ${exercise.name}`} loading="lazy" onError={()=>setImageFailed(true)}/>:<span className="exercise-picker-card-placeholder"><Dumbbell size={22}/><small>{exercise.primary}</small></span>}
      <div className="exercise-picker-card-copy"><span className="exercise-picker-card-meta">{exercise.primary} · {exerciseEquipmentGroup(exercise.equipment)}</span><h4>{exercise.name}</h4><small>{exercise.aliases?.[0]||exercise.secondary}</small><p>{description}</p></div>
    </div>
    <div className="exercise-picker-card-footer"><details><summary>Como executar</summary><ol>{exercise.instructions.slice(0,4).map((step,index)=><li key={index}>{step}</li>)}</ol></details><button type="button" className="primary" disabled={disabled} onClick={()=>onChoose(exercise)}>{actionLabel}</button></div>
  </article>;
}

export function ExercisePicker({onChoose,disabled=false,similarTo}:{onChoose:(exercise:LibraryExercise)=>void;disabled?:boolean;similarTo?:LibraryExercise}){
  const [query,setQuery]=useState(''),[muscle,setMuscle]=useState(''),[equipment,setEquipment]=useState('');
  const pool=useMemo(()=>similarTo?findSimilarExercises(similarTo):exerciseLibrary.filter(item=>item.category==='strength'),[similarTo]);
  const muscles=useMemo(()=>{
    const available=new Set(pool.map(item=>item.primary));
    return [...available].sort((a,b)=>{const ai=priorityMuscles.indexOf(a),bi=priorityMuscles.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b,'pt-BR');});
  },[pool]);
  const equipmentOptions=useMemo(()=>[...new Set(pool.map(item=>exerciseEquipmentGroup(item.equipment)))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[pool]);
  const matches=useMemo(()=>{
    const matching=filterExercises(query,'').filter(item=>pool.includes(item)&&(!muscle||item.primary===muscle)&&(!equipment||exerciseEquipmentGroup(item.equipment)===equipment));
    return matching;
  },[query,muscle,equipment,pool]);
  return <div className="exercise-picker">
    {similarTo&&<div className="exercise-picker-similar-note"><Dumbbell size={16}/><span>Opções semelhantes a <strong>{similarTo.name}</strong>, priorizando o mesmo músculo e equipamento.</span></div>}
    <label className="exercise-picker-search"><Search size={18}/><span className="sr-only">Buscar exercício</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscar por nome, músculo ou equipamento…" disabled={disabled}/></label>
    <div className="exercise-picker-filter-block"><span>Músculo</span><div className="exercise-picker-chips" role="group" aria-label="Filtrar por músculo"><button type="button" className={!muscle?'selected':''} aria-pressed={!muscle} onClick={()=>setMuscle('')}>Todos</button>{muscles.map(item=><button type="button" key={item} className={muscle===item?'selected':''} aria-pressed={muscle===item} onClick={()=>setMuscle(current=>current===item?'':item)}>{item}</button>)}</div></div>
    <div className="exercise-picker-filter-block"><span>Equipamento</span><div className="exercise-picker-chips" role="group" aria-label="Filtrar por equipamento"><button type="button" className={!equipment?'selected':''} aria-pressed={!equipment} onClick={()=>setEquipment('')}>Todos</button>{equipmentOptions.map(item=><button type="button" key={item} className={equipment===item?'selected':''} aria-pressed={equipment===item} onClick={()=>setEquipment(current=>current===item?'':item)}>{item}</button>)}</div></div>
    <div className="exercise-picker-results-heading"><strong>{matches.length} exercícios</strong><span>{matches.length>12?'Mostrando os primeiros 12. Refine a busca para encontrar outros.':similarTo?'Selecione uma alternativa para continuar.':'Selecione um exercício para adicionar à ficha.'}</span></div>
    {matches.length?<div className="exercise-picker-results">{matches.slice(0,12).map(exercise=><ExerciseCard key={exercise.id} exercise={exercise} disabled={disabled} actionLabel={similarTo?'Trocar por este':'Adicionar à ficha'} onChoose={onChoose}/>)}</div>:<p className="exercise-picker-empty">Nenhum exercício encontrado. Tente outro nome ou remova um filtro.</p>}
  </div>;
}
