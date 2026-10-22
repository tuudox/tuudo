import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Info } from 'lucide-react';
import type { TrainingPlan, TrainingProfile } from './workout-plan';

const defaultProfile: Omit<TrainingProfile, 'frequency' | 'weekdays'> = { goal: 'hypertrophy', setup: 'full_gym', focus: [], experience: 'beginner' };

export function WorkoutBlankPlanWizard({ existingPlan, onCancel, onCreate }: { existingPlan: TrainingPlan | null; onCancel: () => void; onCreate: (plan: TrainingPlan, firstDay: number) => Promise<void> }) {
  const [frequency, setFrequency] = useState(existingPlan && existingPlan.profile.frequency >= 2 && existingPlan.profile.frequency <= 7 ? existingPlan.profile.frequency : 3);
  const [title, setTitle] = useState('Minha ficha');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (frequency < 2 || frequency > 7) { setError('Escolha de 2 a 7 treinos por semana.'); return; }
    if (!title.trim()) { setError('Dê um nome para sua ficha.'); return; }
    setSaving(true);
    try {
      const weekdays = Array.from({ length: frequency }, (_, index) => index);
      const profile: TrainingProfile = { ...defaultProfile, frequency, weekdays };
      const plan: TrainingPlan = {
        schema_version: 1, profile, split: title.trim().slice(0, 100), generatedAt: new Date().toISOString(),
        days: weekdays.map((weekday, index) => ({ weekday, title: `Treino ${String.fromCharCode(65 + index)}`, focus: [], exercises: [] })),
        sessions: existingPlan?.sessions || [], targets: existingPlan?.targets || [], cardio: existingPlan?.cardio || [], measures: existingPlan?.measures || [], customExercises: existingPlan?.customExercises || [], workoutReminders: existingPlan?.workoutReminders,
        cardioSettings: existingPlan?.cardioSettings,
      };
      if (existingPlan && !window.confirm('A nova ficha vai substituir a programação semanal atual. Seu histórico, metas, cardio, medidas e biblioteca pessoal de exercícios serão mantidos. Deseja continuar?')) return;
      await onCreate(plan, 0);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível criar a ficha.'); }
    finally { setSaving(false); }
  }
  return <section className="panel workout-wizard workout-blank-wizard" aria-labelledby="blank-workout-title">
    <div className="workout-wizard-heading"><div><span className="eyebrow">CRIAÇÃO MANUAL · ETAPA 1 DE 2</span><h3 id="blank-workout-title">Defina sua ficha</h3><p>Dê um nome e escolha quantos treinos terá na divisão. Você pode seguir a sequência em dias flexíveis e depois adicionar os exercícios.</p></div></div>
    <nav className="workout-step-nav workout-step-nav-manual" aria-label="Etapas da ficha manual"><span className="active" aria-current="step"><i>1</i>Programação</span><span><i>2</i>Exercícios</span></nav>
    <form onSubmit={event => void submit(event)}>
      <label className="workout-blank-title">Nome da ficha<input value={title} maxLength={100} onChange={event => setTitle(event.target.value)} placeholder="Ex.: Minha ficha A/B" required/></label>
      <label className="workout-inline-label">Treinos na divisão por semana<select aria-label="Treinos na divisão por semana" value={frequency} onChange={event => setFrequency(Number(event.target.value))}>{[2,3,4,5,6,7].map(value => <option key={value} value={value}>{value} treinos</option>)}</select></label>
      {existingPlan&&<p className="workout-blank-replacement-note"><Info size={18}/> Ao salvar, esta programação substituirá a atual. Histórico de treinos, metas, cardio, medidas e biblioteca pessoal de exercícios serão mantidos.</p>}
      <p className="workout-blank-note"><Check size={17}/> Você vai montar cada dia escolhendo exercícios da biblioteca ou criando um exercício personalizado.</p>
      {error && <p className="workout-error" role="alert">{error}</p>}
      <div className="workout-wizard-actions"><button type="button" className="capture" disabled={saving} onClick={onCancel}>Cancelar</button><button type="submit" className="primary" disabled={saving}>{saving ? 'Preparando ficha…' : <>Escolher exercícios <ArrowRight size={17}/></>}</button></div>
    </form>
  </section>;
}
