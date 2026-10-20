import { replaceWorkoutDay } from './workout-day-actions';
import { ExercisePicker } from './ExercisePicker';
import { useState, type FormEvent } from 'react';

import { PlannedExerciseDetails } from './ExerciseLibrary';
import { weekdayLabel, workoutFocusAreas, type PlannedWorkoutDay, type TrainingPlan } from './workout-plan';

export function WorkoutDayEditor({ plan, weekday, onCancel, onSave }: { plan: TrainingPlan; weekday: number; onCancel: () => void; onSave: (plan: TrainingPlan) => Promise<void> }) {
  const [day, setDay] = useState<PlannedWorkoutDay>(() => structuredClone(plan.days.find(item => item.weekday === weekday)!));

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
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
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setSaving(true);
    try { await onSave(replaceWorkoutDay(plan, day)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar a ficha.'); }
    finally { setSaving(false); }
  }
  return <section className="panel workout-day-editor" aria-labelledby="day-editor-title">
    <header className="workout-editor-heading"><div><span className="eyebrow">EDIÇÃO DA FICHA</span><h3 id="day-editor-title">Treino de {weekdayLabel(weekday)}</h3><p>Organize os exercícios e ajuste séries, repetições e descanso. Suas mudanças entram na ficha ao salvar.</p></div><span className="workout-editor-count">{day.exercises.length}/12 exercícios</span></header>
    <form onSubmit={submit}>
      <fieldset disabled={saving}>
        <label>Nome da ficha<input required maxLength={100} value={day.title} onChange={event => setDay(current => ({ ...current, title: event.target.value }))}/></label>
        {day.exercises.map((exercise, index) => <section className="workout-editor-exercise" key={index} aria-label={`Exercício ${index + 1}`}>
          <div className="workout-editor-exercise-heading"><span>{String(index + 1).padStart(2, '0')}</span><strong>{exercise.name.trim() || `Novo exercício ${index + 1}`}</strong></div>
          <label>Nome do exercício<input required maxLength={100} value={exercise.name} onChange={event => change(index, { name: event.target.value })}/></label>
          <details><summary>Substituir exercício</summary><ExercisePicker disabled={saving} onChoose={replacement=>change(index,{name:replacement.name,focus:replacement.focus,loadKg:undefined})}/></details><PlannedExerciseDetails name={exercise.name}/>
          <div className="workout-editor-fields">
            <label>Região<select value={exercise.focus} onChange={event => change(index, { focus: event.target.value as typeof exercise.focus })}>{workoutFocusAreas.map(area => <option key={area.value} value={area.value}>{area.label}</option>)}</select></label>
            <label>Carga planejada (kg)<input type="number" min={0} max={2000} step="0.1" value={exercise.loadKg??''} onChange={event=>change(index,{loadKg:event.target.value?event.target.valueAsNumber:undefined})}/></label><label>Séries<input required type="number" min={1} max={8} step={1} value={exercise.sets} onChange={event => change(index, { sets: event.target.valueAsNumber })}/></label>
            <label>Repetições ou tempo<input required maxLength={20} value={exercise.reps} placeholder="Ex.: 8–12 ou 30 s" onChange={event => change(index, { reps: event.target.value })}/></label>
            <label>Descanso (segundos)<input required type="number" min={0} max={600} step={1} value={exercise.restSeconds} onChange={event => change(index, { restSeconds: event.target.valueAsNumber })}/></label>
          </div>
          <div className="workout-editor-actions"><button type="button" className="capture" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Subir exercício ${index + 1}`}>Subir</button><button type="button" className="capture" disabled={index === day.exercises.length - 1} onClick={() => move(index, 1)} aria-label={`Descer exercício ${index + 1}`}>Descer</button><button type="button" className="capture" disabled={day.exercises.length === 1} onClick={() => setDay(current => ({ ...current, exercises: current.exercises.filter((_, position) => position !== index) }))} aria-label={`Remover exercício ${index + 1}`}>Remover</button></div>
        </section>)}
        <div className="workout-editor-add"><details><summary>Adicionar da biblioteca</summary><ExercisePicker disabled={saving||day.exercises.length>=12} onChoose={exercise=>setDay(current=>({...current,exercises:[...current.exercises,{name:exercise.name,focus:exercise.focus,sets:3,reps:exercise.id==='Plank'?'30 s':'8–12',restSeconds:90}]}))}/></details><button className="capture" type="button" disabled={day.exercises.length >= 12} onClick={() => setDay(current => ({ ...current, exercises: [...current.exercises, { name: '', focus: 'chest', sets: 3, reps: '8–12', restSeconds: 90 }] }))}>Adicionar personalizado</button><small>{day.exercises.length} de 12 exercícios</small></div>
      </fieldset>
      {error && <p className="workout-error" role="alert">{error}</p>}
      <div className="workout-editor-actions"><button type="button" className="capture" disabled={saving} onClick={onCancel}>Cancelar edição</button><button className="primary" disabled={saving} type="submit">{saving ? 'Salvando…' : 'Salvar ficha'}</button></div>
    </form>
  </section>;
}
