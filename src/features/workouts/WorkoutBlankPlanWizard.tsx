import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Info } from 'lucide-react';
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
        sessions: existingPlan?.sessions || [], targets: existingPlan?.targets || [], cardio: existingPlan?.cardio || [], measures: existingPlan?.measures || [], customExercises: existingPlan?.customExercises || [], workoutReminders: existingPlan?.workoutReminders,
        cardioSettings: existingPlan?.cardioSettings,
      };
      if (existingPlan && !window.confirm('A nova ficha vai substituir a programação semanal atual. Seu histórico, metas, cardio, medidas e biblioteca pessoal de exercícios serão mantidos. Deseja continuar?')) return;
      await onCreate(plan, selected[0]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível criar a ficha.'); }
    finally { setSaving(false); }
  }
  return <section className="panel workout-wizard workout-blank-wizard" aria-labelledby="blank-workout-title">
    <div className="workout-wizard-heading"><div><span className="eyebrow">CRIAÇÃO MANUAL · ETAPA 1 DE 2</span><h3 id="blank-workout-title">Comece pelos dias da sua ficha</h3><p>Dê um nome à ficha e selecione os dias em que costuma treinar. Depois, você adiciona os exercícios de cada dia.</p></div></div>
    <nav className="workout-step-nav workout-step-nav-manual" aria-label="Etapas da ficha manual"><span className="active" aria-current="step"><i>1</i>Programação</span><span><i>2</i>Exercícios</span></nav>
    <form onSubmit={event => void submit(event)}>
      <label className="workout-blank-title">Nome da ficha<input value={title} maxLength={100} onChange={event => setTitle(event.target.value)} placeholder="Ex.: Minha ficha A/B" required/></label>
      <fieldset className="workout-fieldset"><legend>Em quais dias você quer treinar?</legend><p>Selecione um ou mais dias. Você poderá mudar isso depois.</p><div className="workout-weekdays">{week.map(day => <button type="button" key={day} aria-pressed={selected.includes(day)} className={selected.includes(day) ? 'selected' : ''} onClick={() => toggle(day)}>{days[day].slice(0, 3)}</button>)}</div><small role="status">{selected.length ? `${selected.length} ${selected.length === 1 ? 'dia selecionado' : 'dias selecionados'}${selected.length ? `: ${selected.map(day => days[day]).join(', ')}` : ''}` : 'Nenhum dia selecionado. Escolha pelo menos um.'}</small></fieldset>
      {existingPlan&&<p className="workout-blank-replacement-note"><Info size={18}/> Ao salvar, esta programação substituirá a atual. Histórico de treinos, metas, cardio, medidas e biblioteca pessoal de exercícios serão mantidos.</p>}
      <p className="workout-blank-note"><Check size={17}/> Você vai montar cada dia escolhendo exercícios da biblioteca ou criando um exercício personalizado.</p>
      {error && <p className="workout-error" role="alert">{error}</p>}
      <div className="workout-wizard-actions"><button type="button" className="capture" disabled={saving} onClick={onCancel}>Cancelar</button><button type="submit" className="primary" disabled={saving}>{saving ? 'Preparando ficha…' : <>Escolher exercícios <ArrowRight size={17}/></>}</button></div>
    </form>
  </section>;
}
