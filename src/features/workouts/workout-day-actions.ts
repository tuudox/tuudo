import {validateTrainingPlan,type PlannedWorkoutDay,type TrainingPlan} from './workout-plan';
export function replaceWorkoutDay(plan: TrainingPlan, day: PlannedWorkoutDay): TrainingPlan {
  if (!plan.days.some(item => item.weekday === day.weekday)) throw new Error('Dia de treino não encontrado.');
  const next = { ...plan, days: plan.days.map(item => item.weekday === day.weekday ? { ...day, focus: [...new Set(day.exercises.map(exercise => exercise.focus))] } : item) };
  if (!day.title.trim() || !day.exercises.length || day.exercises.some(exercise => !exercise.name.trim() || !exercise.reps.trim())) throw new Error('Preencha o nome da ficha e mantenha pelo menos um exercício com repetições.');
  return validateTrainingPlan(next);
}
