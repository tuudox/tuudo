import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { replaceWorkoutDay } from './workout-day-actions';
import { ExercisePicker } from './ExercisePicker';
import { PlannedExerciseDetails } from './ExerciseLibrary';
import { findLibraryExercise } from './exercise-library';
import { weekdayLabel, workoutFocusAreas, type PlannedWorkoutDay, type TrainingPlan } from './workout-plan';

export function WorkoutDayEditor({ plan, weekday, onCancel, onSave, manualSetup = false }: { plan: TrainingPlan; weekday: number; onCancel: () => void; onSave: (plan: TrainingPlan) => Promise<void>; manualSetup?: boolean }) {
  const [day, setDay] = useState<PlannedWorkoutDay>(() => structuredClone(plan.days.find(item => item.weekday === weekday)!));
  const [showLibrary, setShowLibrary] = useState(day.exercises.length === 0);
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dayIndex = plan.days.findIndex(item => item.weekday === weekday);
  const nextEmptyDay = plan.days.find(item => item.weekday !== weekday && item.exercises.length === 0);

  function change(index: number, patch: Partial<PlannedWorkoutDay['exercises'][number]>) {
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
    setDay(current => ({ ...current, exercises: [...current.exercises, { name: exercise.name, focus: exercise.focus, sets: 3, reps: exercise.id === 'Plank' ? '30 s' : '8–12', restSeconds: 90 }] }));
    setShowLibrary(false);
    setAnnouncement(`${exercise.name} adicionado. Agora ajuste séries, repetições e descanso.`);
  }
  function addCustom() {
    if (day.exercises.length >= 12) return;
    const index = day.exercises.length + 1;
    setDay(current => ({ ...current, exercises: [...current.exercises, { name: '', focus: 'chest', sets: 3, reps: '8–12', restSeconds: 90 }] }));
    setAnnouncement(`Exercício personalizado ${index} adicionado. Preencha o nome e os detalhes.`);
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setSaving(true);
    try { await onSave(replaceWorkoutDay(plan, day)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a ficha.'); }
    finally { setSaving(false); }
  }

  return <section className="panel workout-day-editor" aria-labelledby="day-editor-title">
    <header className="workout-editor-heading">
      <div>
        <span className="eyebrow">{manualSetup ? `FICHA MANUAL · TREINO ${dayIndex + 1} DE ${plan.days.length}` : 'EDIÇÃO DA FICHA'}</span>
        <h3 id="day-editor-title">Monte o treino de {weekdayLabel(weekday)}</h3>
        <p>{manualSetup ? 'Adicione os exercícios deste dia. Ao salvar, você segue para o próximo dia ainda vazio.' : 'Organize os exercícios e ajuste séries, repetições e descanso. Suas mudanças entram na ficha ao salvar.'}</p>
      </div>
      <span className="workout-editor-count" aria-live="polite">{day.exercises.length} de 12 exercícios</span>
    </header>
    {manualSetup&&<nav className="workout-step-nav workout-step-nav-manual" aria-label="Etapas da ficha manual"><span className="done"><i><Check size={13}/></i>Programação</span><span className="active" aria-current="step"><i>2</i>Exercícios</span></nav>}

    <form onSubmit={submit}>
      <fieldset disabled={saving} className="workout-editor-form">
        <legend className="sr-only">Exercícios do treino de {weekdayLabel(weekday)}</legend>
        <label className="workout-editor-day-title">Nome deste treino<input required maxLength={100} value={day.title} onChange={event => setDay(current => ({ ...current, title: event.target.value }))}/></label>

        <section className="workout-editor-add" aria-labelledby="workout-add-exercise-title">
          <div className="workout-editor-add-heading"><div><h4 id="workout-add-exercise-title">Exercícios do dia</h4><p>Escolha na biblioteca ou cadastre um exercício próprio.</p></div><span>{day.exercises.length}/12</span></div>
          <div className="workout-editor-add-actions">
            <button className="primary" type="button" disabled={day.exercises.length >= 12} aria-expanded={showLibrary} onClick={() => { setShowLibrary(value => !value); setAnnouncement(''); }}>{showLibrary ? 'Fechar busca' : <><Plus size={17}/> Buscar na biblioteca</>}</button>
            <button className="capture" type="button" disabled={day.exercises.length >= 12} onClick={addCustom}><Plus size={17}/> Exercício personalizado</button>
          </div>
          {day.exercises.length === 0 && <p className="workout-editor-empty">Comece buscando um exercício ou crie um personalizado.</p>}
          {showLibrary && <div className="workout-editor-picker"><ExercisePicker disabled={saving || day.exercises.length >= 12} onChoose={addFromLibrary}/></div>}
        </section>

        {announcement && <p className="workout-editor-announcement" role="status">{announcement}</p>}

        {day.exercises.map((exercise, index) => <section className="workout-editor-exercise" key={index} aria-label={`Exercício ${index + 1}`}>
          <div className="workout-editor-exercise-heading"><span>{String(index + 1).padStart(2, '0')}</span><strong>{exercise.name.trim() || `Novo exercício ${index + 1}`}</strong><div className="workout-editor-exercise-actions">
            <button type="button" className="workout-editor-icon-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Subir exercício ${index + 1}`} title="Subir"><ArrowUp size={17}/></button>
            <button type="button" className="workout-editor-icon-button" disabled={index === day.exercises.length - 1} onClick={() => move(index, 1)} aria-label={`Descer exercício ${index + 1}`} title="Descer"><ArrowDown size={17}/></button>
            <button type="button" className="workout-editor-icon-button" onClick={() => setDay(current => ({ ...current, exercises: current.exercises.filter((_, position) => position !== index) }))} aria-label={`Remover exercício ${index + 1}`} title="Remover"><Trash2 size={17}/></button>
          </div></div>
          <label>Nome do exercício<input required maxLength={100} value={exercise.name} placeholder="Ex.: Supino reto" onChange={event => change(index, { name: event.target.value })}/></label>
          <details className="workout-editor-replace"><summary>Trocar por outro exercício</summary><ExercisePicker disabled={saving} similarTo={findLibraryExercise(exercise.name)} onChoose={replacement => change(index, { name: replacement.name, focus: replacement.focus, loadKg: undefined })}/></details>
          <PlannedExerciseDetails name={exercise.name}/>
          <div className="workout-editor-fields">
            <label>Região principal<select value={exercise.focus} onChange={event => change(index, { focus: event.target.value as typeof exercise.focus })}>{workoutFocusAreas.map(area => <option key={area.value} value={area.value}>{area.label}</option>)}</select></label>
            <label>Séries<input required type="number" inputMode="numeric" min={1} max={8} step={1} value={exercise.sets} onChange={event => change(index, { sets: event.target.valueAsNumber })}/></label>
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
