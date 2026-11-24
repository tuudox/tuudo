import type { CardioEntry } from './cardio';
import type { WorkoutSession } from './workout-session';

export const xpPerLevel = 300;

// A workout counts when it was ended after at least one work set was logged.
// This includes partial sessions; an empty session or warm-up-only session
// does not count as a workout performed.
export function completedWorkoutSessions(sessions: WorkoutSession[]) {
  return sessions.filter(session => !!session.finishedAt && session.sets.some(set => set.kind !== 'warmup'));
}

export function workoutGamification(sessions: WorkoutSession[], cardio: CardioEntry[], weeklyTarget: number, now = new Date()) {
  const completed = completedWorkoutSessions(sessions);
  const workSets = completed.reduce((total, session) => total + session.sets.filter(set => set.kind !== 'warmup').length, 0);
  const cardioMinutes = cardio.reduce((total, entry) => total + entry.minutes, 0);
  const xp = completed.length * 50 + workSets * 5 + Math.floor(cardioMinutes / 5) * 10;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const levelXp = xp % xpPerLevel;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weeklyWorkouts = completed.filter(session => new Date(session.startedAt) >= monday && new Date(session.startedAt) <= now).length;
  const weeklyCardioMinutes = cardio.filter(entry => {
    const [year, month, day] = entry.date.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date >= monday && date <= now;
  }).reduce((total, entry) => total + entry.minutes, 0);
  const badges = [
    { id: 'first-workout', title: 'Primeiro treino', value: completed.length, target: 1, unit: 'treino' },
    { id: 'five-workouts', title: 'Ritmo constante', value: completed.length, target: 5, unit: 'treinos' },
    { id: 'ten-workouts', title: '10 treinos completos', value: completed.length, target: 10, unit: 'treinos' },
    { id: 'twenty-five-workouts', title: '25 treinos completos', value: completed.length, target: 25, unit: 'treinos' },
    { id: 'fifty-workouts', title: '50 treinos completos', value: completed.length, target: 50, unit: 'treinos' },
    { id: 'seventy-five-workouts', title: '75 treinos completos', value: completed.length, target: 75, unit: 'treinos' },
    { id: 'hundred-workouts', title: '100 treinos completos', value: completed.length, target: 100, unit: 'treinos' },
    { id: 'cardio-hour', title: 'Uma hora de cardio', value: cardioMinutes, target: 60, unit: 'min' },
    { id: 'five-cardio-hours', title: '5 horas de cardio', value: cardioMinutes, target: 300, unit: 'min' },
    { id: 'ten-cardio-hours', title: '10 horas de cardio', value: cardioMinutes, target: 600, unit: 'min' },
    { id: 'twenty-cardio-hours', title: '20 horas de cardio', value: cardioMinutes, target: 1200, unit: 'min' },
    { id: 'hundred-sets', title: '100 séries de trabalho', value: workSets, target: 100, unit: 'séries' },
    { id: 'two-hundred-fifty-sets', title: '250 séries de trabalho', value: workSets, target: 250, unit: 'séries' },
    { id: 'five-hundred-sets', title: '500 séries de trabalho', value: workSets, target: 500, unit: 'séries' },
    { id: 'seven-fifty-sets', title: '750 séries de trabalho', value: workSets, target: 750, unit: 'séries' },
    { id: 'thousand-sets', title: '1.000 séries de trabalho', value: workSets, target: 1000, unit: 'séries' },
  ].map(badge => ({ ...badge, progress: Math.min(badge.value, badge.target), unlocked: badge.value >= badge.target }));
  return { xp, level, levelXp, levelProgress: Math.round(levelXp / xpPerLevel * 100), weeklyTarget: Math.max(1, weeklyTarget), weeklyWorkouts, weeklyCardioMinutes, completedCount: completed.length, workSets, cardioMinutes, badges };
}
