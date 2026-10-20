import { exerciseLibrary } from './exercise-library';
import { validateTrainingPlan, type TrainingPlan, type TrainingProfile, type PlannedWorkoutDay } from './workout-plan';

const setupGear: Record<TrainingProfile['setup'], string[]> = {
  full_gym: [], studio: [], home_weights: ['Peso corporal', 'Halteres', 'Halter e banco', 'Halteres e banco', 'Elásticos', 'Kettlebell'], bodyweight: ['Peso corporal'],
};

export async function generateAiWorkout(profile: TrainingProfile, accessToken: string | undefined): Promise<TrainingPlan> {
  if (!accessToken) throw new Error('Entre na sua conta para gerar uma ficha com IA.');
  const excluded = new Set((profile.excludedExercises || []).map(name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()));
  const equipment = profile.equipment?.length ? profile.equipment : setupGear[profile.setup];
  const areas = profile.focus.length ? profile.focus : ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'] as const;
  const candidates = exerciseLibrary.filter(item => areas.includes(item.focus) && (!item.category || item.category === 'strength') && !excluded.has(item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()) && (profile.experience === 'beginner' ? !item.level || item.level === 'beginner' : profile.experience === 'intermediate' ? item.level !== 'expert' : true) && (!equipment.length || equipment.includes(item.equipment))).slice(0, 450);
  if (candidates.length < 4) throw new Error('Não encontrei exercícios suficientes com esses filtros. Ajuste equipamentos ou exercícios a evitar.');
  const response = await fetch('/api/workout-generate', { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ profile: { goal: profile.goal, frequency: profile.frequency, weekdays: profile.weekdays, setup: profile.setup, experience: profile.experience, focus: profile.focus, equipment: profile.equipment, minutes: profile.minutes }, candidates: candidates.map(({ name, focus, equipment: itemEquipment }) => ({ name, focus, equipment: itemEquipment })) }) });
  const data = await response.json() as { error?: string; split?: unknown; days?: unknown };
  if (!response.ok) throw new Error(data.error || 'Não foi possível gerar a ficha com IA.');
  if (typeof data.split !== 'string' || !Array.isArray(data.days)) throw new Error('A resposta da IA veio incompleta. Tente gerar novamente.');
  const allowed = new Map(candidates.map(item => [item.name, item]));
  const days = (data.days as Array<{ weekday?: unknown; title?: unknown; exercises?: unknown }>).map(day => {
    if (!Number.isInteger(day.weekday) || !profile.weekdays.includes(day.weekday as number) || typeof day.title !== 'string' || !Array.isArray(day.exercises)) throw new Error('A IA retornou uma ficha em formato inválido.');
    const exercises = day.exercises.map(raw => {
      const item = raw as { name?: unknown; focus?: unknown; sets?: unknown; reps?: unknown; restSeconds?: unknown };
      const canonical = typeof item.name === 'string' ? allowed.get(item.name) : undefined;
      if (!canonical || item.focus !== canonical.focus) throw new Error('A IA incluiu um exercício fora da biblioteca. Gere novamente.');
      return { name: canonical.name, focus: canonical.focus, sets: item.sets as number, reps: item.reps as string, restSeconds: item.restSeconds as number };
    });
    return { weekday: day.weekday as number, title: day.title.slice(0, 100), focus: [...new Set(exercises.map(item => item.focus))], exercises } satisfies PlannedWorkoutDay;
  });
  if (days.length !== profile.frequency || new Set(days.map(day => day.weekday)).size !== profile.frequency) throw new Error('A IA não incluiu todos os dias escolhidos. Gere novamente.');
  return validateTrainingPlan({ schema_version: 1, profile, split: data.split.slice(0, 100), days, generatedAt: new Date().toISOString() });
}
