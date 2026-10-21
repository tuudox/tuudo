import { BodyMap } from './BodyMap';
import { useState } from 'react';
import { secondaryExerciseRegions, exerciseLibrary, filterExercises, findLibraryExercise, type LibraryExercise } from './exercise-library';
import { workoutFocusAreas } from './workout-plan';

function ExerciseDetails({ exercise }: { exercise: LibraryExercise }) {
  return <div className="exercise-details"><details><summary>Ver região no corpo</summary><div className="workout-body-pair"><BodyMap values={{...Object.fromEntries(secondaryExerciseRegions(exercise.name).map(region=>[region,0.4])),[exercise.focus]:1}}/><BodyMap values={{...Object.fromEntries(secondaryExerciseRegions(exercise.name).map(region=>[region,0.4])),[exercise.focus]:1}} back/></div></details>
    {exercise.hasImages!==false?<div className="exercise-images">{[0, 1].map(frame => <figure key={frame}><img src={`/exercises/${exercise.id}/${frame}.jpg`} alt={`${exercise.name} — posição ${frame + 1}`} loading="lazy" width={300} height={300}/><figcaption>Posição {frame + 1}</figcaption></figure>)}</div>:<p>Demonstração visual ainda não disponível para este exercício. Consulte as instruções e a região trabalhada.</p>}
    <p><strong>Principal:</strong> {exercise.primary}<br/><strong>Secundários:</strong> {exercise.secondary}<br/><strong>Equipamento:</strong> {exercise.equipment}</p>
    <ol>{exercise.instructions.map(step => <li key={step}>{step}</li>)}</ol>
    {exercise.source==='wger'&&<small className="exercise-source-attribution">Texto de {exercise.sourceAuthor} · <a href={exercise.sourceUrl} target="_blank" rel="noreferrer">wger</a> · <a href={exercise.licenseUrl} target="_blank" rel="noreferrer">{exercise.license}</a></small>}
  </div>;
}

export function PlannedExerciseDetails({ name }: { name: string }) {
  const exercise = findLibraryExercise(name);
  return exercise ? <details className="planned-exercise-details"><summary>Ver execução e músculos</summary><ExerciseDetails exercise={exercise}/></details> : null;
}

export function ExerciseLibrary() {
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState('');
  const [page,setPage]=useState(0);
  const matches=filterExercises(query,focus);
  const pages=Math.max(1,Math.ceil(matches.length/20));
  const currentPage=Math.min(page,pages-1);
  const exercises = matches.slice(currentPage*20,currentPage*20+20);
  return <section className="panel exercise-library" aria-labelledby="exercise-library-title">
    <h3 id="exercise-library-title">Biblioteca de exercícios</h3>
    <p>{exerciseLibrary.length} exercícios em português. O conjunto inicial tem imagens; os demais têm instruções e mapa da região. Toque para consultar.</p>
    <div className="exercise-library-filters"><label>Buscar exercício ou músculo<input type="search" value={query} onChange={event => {setQuery(event.target.value);setPage(0);}} placeholder="Ex.: supino, bíceps, halteres"/></label><label>Região<select value={focus} onChange={event => {setFocus(event.target.value);setPage(0);}}><option value="">Todas as regiões</option>{workoutFocusAreas.map(area => <option key={area.value} value={area.value}>{area.label}</option>)}</select></label></div>
    <p role="status">{matches.length} {matches.length === 1 ? 'exercício encontrado' : 'exercícios encontrados'} · página {currentPage+1} de {pages}</p>
    {exercises.length ? <div className="exercise-library-list">{exercises.map(exercise => <details key={exercise.id}><summary><span>{exercise.name}<small>{exercise.primary} · {exercise.equipment}</small></span></summary><ExerciseDetails exercise={exercise}/></details>)}</div> : <p>Nenhum exercício encontrado. Altere a busca ou a região.</p>}
    <div className="workout-editor-actions"><button className="capture" disabled={currentPage===0} onClick={()=>setPage(current=>Math.max(0,current-1))}>Página anterior</button><button className="capture" disabled={currentPage>=pages-1} onClick={()=>setPage(current=>current+1)}>Próxima página</button></div>
    <small>Catálogo: <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">Free Exercise DB</a> · <a href="/exercises/LICENSE.md">Unlicense</a>. Tradução comunitária: <a href="https://github.com/gugeldev/exercicios-bd-ptbr" target="_blank" rel="noreferrer">Exercícios BD PT-BR</a> · <a href="/exercises/TRANSLATION-LICENSE">CC0</a>. Exercícios adicionais: <a href="/exercises/wger-attribution.md">wger</a> · licenças e autores indicados em cada registro.</small>
  </section>;
}
