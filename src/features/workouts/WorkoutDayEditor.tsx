import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { replaceWorkoutDay } from './workout-day-actions';
import { ExercisePicker } from './ExercisePicker';
import { PlannedExerciseDetails } from './ExerciseLibrary';
import { customExercisesAsLibrary, findLibraryExercise } from './exercise-library';
import { prepareProgressPhoto } from './body-progress';
import { focusLabel, trainingDayLabel, workoutFocusAreas, type CustomExercise, type PlannedWorkoutDay, type TrainingPlan } from './workout-plan';

export function WorkoutDayEditor({ plan, weekday, onCancel, onSave, manualSetup = false }: { plan: TrainingPlan; weekday: number; onCancel: () => void; onSave: (plan: TrainingPlan) => Promise<void>; manualSetup?: boolean }) {
  const [day, setDay] = useState<PlannedWorkoutDay>(() => structuredClone(plan.days.find(item => item.weekday === weekday)!));
  const [customExercises,setCustomExercises]=useState<CustomExercise[]>(()=>structuredClone(plan.customExercises||[]));
  const [showLibrary, setShowLibrary] = useState(day.exercises.length === 0);
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dayIndex = plan.days.findIndex(item => item.weekday === weekday);
  const nextEmptyDay = plan.days.find(item => item.weekday !== weekday && item.exercises.length === 0);

  function change(index: number, patch: Partial<PlannedWorkoutDay['exercises'][number]>) {
    const current=day.exercises[index];
    if(current?.customExerciseId&&(!('customExerciseId' in patch)||patch.customExerciseId===current.customExerciseId)&&('name' in patch||'focus' in patch))setCustomExercises(items=>items.map(item=>item.id===current.customExerciseId?{...item,...(patch.name!==undefined?{name:patch.name}:{}),...(patch.focus!==undefined?{focus:patch.focus,primary:focusLabel(patch.focus)}:{})}:item));
    setDay(current => ({ ...current, exercises: current.exercises.map((exercise, position) => position === index ? { ...exercise, ...patch } : exercise) }));
  }
  function move(index: number, offset: number) {
    setDay(current => {
      const exercises = [...current.exercises];
      [exercises[index], exercises[index + offset]] = [exercises[index + offset], exercises[index]];
      return { ...current, exercises };
    });
  }
  function addFromLibrary(exercise: Parameters<Parameters<typeof ExercisePicker>[0]['onChoose']>[0]) {
    if (day.exercises.length >= 12) return;
    setDay(current => ({ ...current, exercises: [...current.exercises, { name: exercise.name, focus: exercise.focus, sets: 3, reps: exercise.id === 'Plank' ? '30 s' : '8–12', restSeconds: 90,...(exercise.source==='user'?{customExerciseId:exercise.id}:{}) }] }));
    setShowLibrary(false);
    setAnnouncement(`${exercise.name} adicionado. Agora ajuste séries, repetições e descanso.`);
  }
  function addCustom() {
    if (day.exercises.length >= 12) return;
    const index = day.exercises.length + 1;
    const id=`custom-${crypto.randomUUID()}`;
    setCustomExercises(items=>[...items,{id,name:'',focus:'chest',equipment:'Peso corporal',primary:focusLabel('chest'),secondary:'',instructions:[],source:'user',category:'strength',level:'intermediate',hasImages:false}]);
    setDay(current => ({ ...current, exercises: [...current.exercises, { name: '', focus: 'chest', sets: 3, reps: '8–12', restSeconds: 90,customExerciseId:id }] }));
    setAnnouncement(`Exercício personalizado ${index} adicionado. Preencha o nome e os detalhes.`);
  }
  function changeCustom(id:string,patch:Partial<CustomExercise>){setCustomExercises(items=>items.map(item=>item.id===id?{...item,...patch}:item));}
  async function addCustomPhoto(id:string,file:File){setError('');try{const imageDataUrl=await prepareProgressPhoto(file);changeCustom(id,{imageDataUrl});}catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível preparar a foto.');}}
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setSaving(true);
    try { await onSave(replaceWorkoutDay({...plan,customExercises:customExercises.filter(item=>item.name.trim())}, day)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a ficha.'); }
    finally { setSaving(false); }
  }

  return <section className="panel workout-day-editor" aria-labelledby="day-editor-title">
    <header className="workout-editor-heading">
      <div>
        <span className="eyebrow">{manualSetup ? `FICHA MANUAL · TREINO ${dayIndex + 1} DE ${plan.days.length}` : 'EDIÇÃO DA FICHA'}</span>
        <h3 id="day-editor-title">Monte o {trainingDayLabel(dayIndex)}</h3>
        <p>{manualSetup ? 'Adicione os exercícios deste dia. Ao salvar, você segue para o próximo dia ainda vazio.' : 'Organize os exercícios e ajuste séries, repetições e descanso. Suas mudanças entram na ficha ao salvar.'}</p>
      </div>
      <span className="workout-editor-count" aria-live="polite">{day.exercises.length} de 12 exercícios</span>
    </header>
    {manualSetup&&<nav className="workout-step-nav workout-step-nav-manual" aria-label="Etapas da ficha manual"><span className="done"><i><Check size={13}/></i>Programação</span><span className="active" aria-current="step"><i>2</i>Exercícios</span></nav>}

    <form onSubmit={submit}>
      <fieldset disabled={saving} className="workout-editor-form">
        <legend className="sr-only">Exercícios do {trainingDayLabel(dayIndex)}</legend>
        <label className="workout-editor-day-title">Nome deste treino<input required maxLength={100} value={day.title} onChange={event => setDay(current => ({ ...current, title: event.target.value }))}/></label>

        <section className="workout-editor-add" aria-labelledby="workout-add-exercise-title">
          <div className="workout-editor-add-heading"><div><h4 id="workout-add-exercise-title">Exercícios do dia</h4><p>Escolha na biblioteca ou cadastre um exercício próprio.</p></div><span>{day.exercises.length}/12</span></div>
          <div className="workout-editor-add-actions">
            <button className="primary" type="button" disabled={day.exercises.length >= 12} aria-expanded={showLibrary} onClick={() => { setShowLibrary(value => !value); setAnnouncement(''); }}>{showLibrary ? 'Fechar busca' : <><Plus size={17}/> Buscar na biblioteca</>}</button>
            <button className="capture" type="button" disabled={day.exercises.length >= 12} onClick={addCustom}><Plus size={17}/> Exercício personalizado</button>
          </div>
          {day.exercises.length === 0 && <p className="workout-editor-empty">Comece buscando um exercício ou crie um personalizado.</p>}
          {showLibrary && <div className="workout-editor-picker"><ExercisePicker customExercises={customExercises.filter(item=>item.name.trim())} disabled={saving || day.exercises.length >= 12} onChoose={addFromLibrary}/></div>}
        </section>

        {announcement && <p className="workout-editor-announcement" role="status">{announcement}</p>}

        {day.exercises.map((exercise, index) => <section className="workout-editor-exercise" key={index} aria-label={`Exercício ${index + 1}`}>
          <div className="workout-editor-exercise-heading"><span>{String(index + 1).padStart(2, '0')}</span><strong>{exercise.name.trim() || `Novo exercício ${index + 1}`}</strong><div className="workout-editor-exercise-actions">
            <button type="button" className="workout-editor-icon-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Subir exercício ${index + 1}`} title="Subir"><ArrowUp size={17}/></button>
            <button type="button" className="workout-editor-icon-button" disabled={index === day.exercises.length - 1} onClick={() => move(index, 1)} aria-label={`Descer exercício ${index + 1}`} title="Descer"><ArrowDown size={17}/></button>
            <button type="button" className="workout-editor-icon-button" onClick={() => setDay(current => ({ ...current, exercises: current.exercises.filter((_, position) => position !== index) }))} aria-label={`Remover exercício ${index + 1}`} title="Remover"><Trash2 size={17}/></button>
          </div></div>
          <label>Nome do exercício<input required maxLength={100} value={exercise.name} placeholder="Ex.: Supino reto" onChange={event => change(index, { name: event.target.value })}/></label>
          {exercise.customExerciseId&&customExercises.find(item=>item.id===exercise.customExerciseId)&&(()=>{const custom=customExercises.find(item=>item.id===exercise.customExerciseId)!;return <section className="workout-custom-exercise"><div><strong>Salvar na sua biblioteca pessoal</strong><p>A foto e a descrição ficam disponíveis nas próximas fichas desta conta.</p></div><label>Descrição do exercício <span className="workout-editor-optional">Opcional</span><textarea maxLength={1200} rows={3} value={custom.instructions[0]||''} placeholder="Descreva como executar o movimento…" onChange={event=>changeCustom(custom.id,{instructions:event.target.value.trim()? [event.target.value]:[]})}/></label><div className="workout-custom-photo-label"><label>Foto do exercício <span className="workout-editor-optional">Opcional</span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" aria-label={`Foto de ${exercise.name||'exercício personalizado'}`} onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void addCustomPhoto(custom.id,file);}}/></label>{custom.imageDataUrl&&<span className="workout-custom-photo-preview"><img src={custom.imageDataUrl} alt={`Prévia da foto de ${exercise.name}`}/><button type="button" className="workout-editor-icon-button" aria-label={`Remover foto de ${exercise.name}`} onClick={()=>changeCustom(custom.id,{imageDataUrl:undefined})}>Remover foto</button></span>}<small>A imagem é reduzida para salvar na sua biblioteca.</small></div></section>;})()}
          <details className="workout-editor-replace"><summary>Trocar por outro exercício</summary><ExercisePicker customExercises={customExercises.filter(item=>item.name.trim())} disabled={saving} similarTo={customExercisesAsLibrary(customExercises).find(item=>item.id===exercise.customExerciseId)||findLibraryExercise(exercise.name)} onChoose={replacement => change(index, { name: replacement.name, focus: replacement.focus, loadKg: undefined,customExerciseId:replacement.source==='user'?replacement.id:undefined })}/></details>
          <PlannedExerciseDetails name={exercise.name} focus={exercise.focus} customExerciseId={exercise.customExerciseId} customExercises={customExercises}/>
          <div className="workout-editor-fields">
            <label>Região principal<select value={exercise.focus} onChange={event => change(index, { focus: event.target.value as typeof exercise.focus })}>{workoutFocusAreas.map(area => <option key={area.value} value={area.value}>{area.label}</option>)}</select></label>
            <div className="workout-editor-series">
              <label>Séries<input required type="number" inputMode="numeric" min={1} max={8} step={1} value={exercise.sets} onChange={event => change(index, { sets: event.target.valueAsNumber })}/></label>
              <button type="button" className="capture" aria-label="Adicionar série" title="Adicionar série" disabled={!Number.isInteger(exercise.sets)||exercise.sets<1||exercise.sets>=8} onClick={()=>change(index,{sets:exercise.sets+1})}><Plus size={17}/></button>
            </div>
            <label>Repetições ou tempo<input required type="text" inputMode="text" maxLength={20} value={exercise.reps} placeholder="Ex.: 8–12 ou 30 s" onChange={event => change(index, { reps: event.target.value })}/></label>
            <label>Carga (kg) <span className="workout-editor-optional">Opcional</span><input type="number" inputMode="decimal" min={0} max={2000} step="0.1" value={exercise.loadKg ?? ''} onChange={event => change(index, { loadKg: event.target.value ? event.target.valueAsNumber : undefined })}/></label>
            <label>Descanso (segundos)<input required type="number" inputMode="numeric" min={0} max={600} step={1} value={exercise.restSeconds} onChange={event => change(index, { restSeconds: event.target.valueAsNumber })}/></label>
          </div>
        </section>)}
      </fieldset>
      {error && <p className="workout-error" role="alert">{error}</p>}
      <div className="workout-editor-actions workout-editor-footer"><button type="button" className="capture" disabled={saving} onClick={onCancel}>Voltar às fichas</button><button className="primary" disabled={saving} type="submit">{saving ? 'Salvando…' : manualSetup && nextEmptyDay ? `Salvar e continuar para Treino ${plan.days.findIndex(item => item.weekday === nextEmptyDay.weekday) + 1}` : 'Salvar ficha'}</button></div>
    </form>
  </section>;
}
