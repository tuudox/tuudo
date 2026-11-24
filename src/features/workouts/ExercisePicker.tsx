import {useEffect,useMemo,useState} from 'react';
import {Dumbbell,Search} from 'lucide-react';
import type {LibraryExercise} from './exercise-library';
import {focusLabel,type CustomExercise} from './workout-plan';

const priorityMuscles=['Peitoral','Dorsais','Região média das costas','Quadríceps','Posteriores da coxa','Glúteos','Ombros','Trapézio','Bíceps','Tríceps','Panturrilhas','Abdômen'];
function ExerciseCard({exercise,onChoose,disabled,actionLabel}:{exercise:LibraryExercise;onChoose:(exercise:LibraryExercise)=>void;disabled:boolean;actionLabel:string}){
  const [imageFailed,setImageFailed]=useState(false);
  const hasImage=Boolean(exercise.imageDataUrl)&&!imageFailed||exercise.hasImages!==false&&!imageFailed;
  const imageSource=exercise.imageDataUrl||`/exercises/${exercise.id}/0.jpg`;
  const description=exercise.instructions[0];
  return <article className="exercise-picker-card">
    <div className="exercise-picker-card-main">
      {hasImage?<img className="exercise-picker-card-image" src={imageSource} alt={`Demonstração de ${exercise.name}`} loading="lazy" onError={()=>setImageFailed(true)}/>:<span className="exercise-picker-card-placeholder"><Dumbbell size={22}/><small>{exercise.primary}</small></span>}
      <div className="exercise-picker-card-copy"><span className="exercise-picker-card-meta">{exercise.primary} · {exercise.equipment}</span><h4>{exercise.name}</h4><small>{exercise.source==='user'?'Exercício da sua biblioteca':exercise.aliases?.[0]||exercise.secondary}</small><p>{description}</p>{exercise.source==='wger'&&<small className="exercise-source-attribution">Texto de {exercise.sourceAuthor} · <a href={exercise.sourceUrl} target="_blank" rel="noreferrer">wger</a> · <a href={exercise.licenseUrl} target="_blank" rel="noreferrer">{exercise.license}</a></small>}</div>
    </div>
    <div className="exercise-picker-card-footer"><details><summary>Como executar</summary><ol>{exercise.instructions.slice(0,4).map((step,index)=><li key={index}>{step}</li>)}</ol></details><button type="button" className="primary" disabled={disabled} onClick={()=>onChoose(exercise)}>{actionLabel}</button></div>
  </article>;
}

export function ExercisePicker({onChoose,disabled=false,similarTo,customExercises=[]}:{onChoose:(exercise:LibraryExercise)=>void;disabled?:boolean;similarTo?:LibraryExercise;customExercises?:CustomExercise[]}){
  const [query,setQuery]=useState(''),[muscle,setMuscle]=useState(''),[equipment,setEquipment]=useState('');
  const [catalog,setCatalog]=useState<Awaited<ReturnType<typeof import('./exercise-library').loadExerciseLibrary>>|null>(null);
  useEffect(()=>{let active=true;void import('./exercise-library').then(module=>module.loadExerciseLibrary()).then(value=>{if(active)setCatalog(value);});return()=>{active=false;};},[]);
  const personalLibrary=useMemo(()=>catalog?.customExercisesAsLibrary(customExercises)||[],[catalog,customExercises]);
  const library=useMemo(()=>[...(catalog?.exerciseLibrary||[]),...personalLibrary],[catalog,personalLibrary]);
  const pool=useMemo(()=>!catalog?[]:similarTo?catalog.findSimilarExercises(similarTo,library):library.filter(catalog.isStrengthExercise),[catalog,similarTo,library]);
  const suggestionsMatchPrimary=!!similarTo&&pool.length>=3&&pool.every(item=>item.primary.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===similarTo.primary.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
  const searchPool=similarTo&&query.trim()?library.filter(item=>catalog?.isStrengthExercise(item)):pool;
  const muscles=useMemo(()=>{
    const available=new Set(pool.map(item=>item.primary));
    return [...available].sort((a,b)=>{const ai=priorityMuscles.indexOf(a),bi=priorityMuscles.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b,'pt-BR');});
  },[pool]);
  const equipmentOptions=useMemo(()=>catalog?[...new Set(pool.map(item=>catalog.exerciseEquipmentGroup(item.equipment)))].sort((a,b)=>a.localeCompare(b,'pt-BR')):[],[catalog,pool]);
  const matches=useMemo(()=>{
    const matching=catalog?catalog.filterExercises(query,'',library).filter(item=>searchPool.includes(item)&&item.name!==similarTo?.name&&(!muscle||item.primary===muscle)&&(!equipment||catalog.exerciseEquipmentGroup(item.equipment)===equipment)):[];
    return matching;
  },[catalog,query,muscle,equipment,searchPool,library,similarTo?.name]);
  const visibleLimit=similarTo&&!query.trim()?4:12;
  return <div className="exercise-picker">
    {!catalog&&<p role="status">Carregando biblioteca de exercícios…</p>}
    {similarTo&&<div className="exercise-picker-similar-note"><Dumbbell size={16}/><span>{query.trim()?'A busca considera todos os exercícios de força da biblioteca. Confira o músculo principal indicado em cada opção.':suggestionsMatchPrimary?'Sugestões com o mesmo músculo principal:':'Há poucas alternativas para este músculo; estas opções são da mesma região. Confira o alvo indicado em cada exercício:'} {!query.trim()&&<strong>{suggestionsMatchPrimary?similarTo.primary:focusLabel(similarTo.focus)}</strong>}{!query.trim()&&'.'}</span></div>}
    <label className="exercise-picker-search"><Search size={18}/><span className="sr-only">Buscar exercício</span><input autoFocus type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder={similarTo?`Buscar alternativa para ${similarTo.primary}…`:'Ex.: leg press, cadeira abdutora, pulley…'} disabled={disabled}/></label>
    {!similarTo&&<><div className="exercise-picker-filter-block"><span>Músculo</span><div className="exercise-picker-chips" role="group" aria-label="Filtrar por músculo"><button type="button" className={!muscle?'selected':''} aria-pressed={!muscle} onClick={()=>setMuscle('')}>Todos</button>{muscles.map(item=><button type="button" key={item} className={muscle===item?'selected':''} aria-pressed={muscle===item} onClick={()=>setMuscle(current=>current===item?'':item)}>{item}</button>)}</div></div>
    <div className="exercise-picker-filter-block"><span>Equipamento</span><div className="exercise-picker-chips" role="group" aria-label="Filtrar por equipamento"><button type="button" className={!equipment?'selected':''} aria-pressed={!equipment} onClick={()=>setEquipment('')}>Todos</button>{equipmentOptions.map(item=><button type="button" key={item} className={equipment===item?'selected':''} aria-pressed={equipment===item} onClick={()=>setEquipment(current=>current===item?'':item)}>{item}</button>)}</div></div></>}
    <div className="exercise-picker-results-heading"><strong>{similarTo&&!query.trim()?`${Math.min(matches.length,visibleLimit)} sugestões`:`${matches.length} exercícios`}</strong><span>{matches.length>visibleLimit?'Mostrando as primeiras opções. Use a busca para encontrar outras.':similarTo?'Escolha uma alternativa para continuar.':'Selecione um exercício para adicionar à ficha.'}</span></div>
    {matches.length?<div className="exercise-picker-results">{matches.slice(0,visibleLimit).map(exercise=><ExerciseCard key={exercise.id} exercise={exercise} disabled={disabled} actionLabel={similarTo?'Trocar por este':'Adicionar à ficha'} onChoose={onChoose}/>)}</div>:<p className="exercise-picker-empty">Nenhum exercício encontrado. Tente outro nome ou remova um filtro.</p>}
  </div>;
}
