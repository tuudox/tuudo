import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { TrainingPlan, TrainingProfile } from './workout-plan';

const week = [1, 2, 3, 4, 5, 6, 0];
const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const defaultProfile: Omit<TrainingProfile, 'frequency' | 'weekdays'> = { goal: 'hypertrophy', setup: 'full_gym', focus: [], experience: 'beginner' };

export function WorkoutBlankPlanWizard({ existingPlan, onCancel, onCreate }: { existingPlan: TrainingPlan | null; onCancel: () => void; onCreate: (plan: TrainingPlan, firstDay: number) => Promise<void> }) {
  const [selected, setSelected] = useState<number[]>(existingPlan?.profile.weekdays ?? []);
  const [title, setTitle] = useState('Minha ficha');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  function toggle(day: number) { setSelected(current => current.includes(day) ? current.filter(value => value !== day) : [...current, day].sort((a, b) => week.indexOf(a) - week.indexOf(b))); }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (!selected.length) { setError('Escolha pelo menos um dia para sua ficha.'); return; }
    if (!title.trim()) { setError('Dê um nome para sua ficha.'); return; }
    setSaving(true);
    try {
      const profile: TrainingProfile = { ...defaultProfile, frequency: selected.length, weekdays: selected };
      const plan: TrainingPlan = {
        schema_version: 1, profile, split: title.trim().slice(0, 100), generatedAt: new Date().toISOString(),
        days: selected.map((weekday, index) => ({ weekday, title: `${String.fromCharCode(65 + index)} · ${days[weekday]}`, focus: [], exercises: [] })),
        sessions: existingPlan?.sessions || [], targets: existingPlan?.targets || [], cardio: existingPlan?.cardio || [], measures: existingPlan?.measures || [], workoutReminders: existingPlan?.workoutReminders,
      };
      if (existingPlan && !window.confirm('A nova ficha vai substituir a programação semanal atual. Seu histórico, metas, cardio e medidas serão mantidos. Deseja continuar?')) return;
      await onCreate(plan, selected[0]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível criar a ficha.'); }
    finally { setSaving(false); }
  }
  return <section className="panel workout-wizard workout-blank-wizard" aria-labelledby="blank-workout-title">
    <div className="workout-wizard-heading"><div><span className="eyebrow">MONTAGEM MANUAL</span><h3 id="blank-workout-title">Comece com uma ficha em branco</h3><p>Escolha os dias. Depois, inclua os exercícios, séries, repetições, cargas e intervalos do seu jeito.</p></div><button className="capture" type="button" onClick={onCancel}>Cancelar</button></div>
    <form onSubmit={event => void submit(event)}>
      <label className="workout-blank-title">Nome da programação<input value={title} maxLength={100} onChange={event => setTitle(event.target.value)} placeholder="Ex.: Minha ficha A/B" required/></label>
      <fieldset className="workout-fieldset"><legend>Em quais dias você vai treinar?</legend><div className="workout-weekdays">{week.map(day => <button type="button" key={day} aria-pressed={selected.includes(day)} className={selected.includes(day) ? 'selected' : ''} onClick={() => toggle(day)}>{days[day].slice(0, 3)}</button>)}</div><small>{selected.length} {selected.length === 1 ? 'dia selecionado' : 'dias selecionados'}.</small></fieldset>
      <p className="workout-blank-note"><Check size={17}/> Sua ficha começa vazia. Você poderá adicionar até 12 exercícios por dia e editar tudo antes de iniciar.</p>
      {existingPlan && <p className="workout-blank-note">A programação semanal atual será substituída quando você confirmar; o histórico de treinos, metas, cardio e medidas fica preservado.</p>}
      {error && <p className="workout-error" role="alert">{error}</p>}
      <div className="workout-wizard-actions"><button type="button" className="capture" disabled={saving} onClick={onCancel}><ArrowLeft size={17}/>Voltar</button><button type="submit" className="primary" disabled={saving || selected.length === 0}>{saving ? 'Criando ficha…' : <>Criar ficha e adicionar exercícios <ArrowRight size={17}/></>}</button></div>
    </form>
  </section>;
}
