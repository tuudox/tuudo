import type { PlannedWorkoutDay, TrainingPlan, WorkoutFocus } from './workout-plan';
import type { WorkoutSession } from './workout-session';
import { secondaryExerciseRegions } from './exercise-library';

/** Conservative reference interval for repeating higher-intensity work on a muscle group. */
export const MINIMUM_MUSCLE_RECOVERY_HOURS = 48;
export const WORKOUT_PLAN_REVIEW_DAYS = 42;

export function workoutPlanReview(plan: TrainingPlan, now = new Date()) {
  const started = (plan.sessions || [])
    .filter(session => Date.parse(session.startedAt) >= Date.parse(plan.generatedAt) &&
      (session.sets.some(set => set.kind !== 'warmup') || !session.finishedAt))
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))[0];
  if (!started) return undefined;
  const startDate = new Date(started.startedAt);
  const dueDate = new Date(startDate.getTime() + WORKOUT_PLAN_REVIEW_DAYS * 24 * 60 * 60 * 1000);
  const daysRemaining = Math.ceil((dueDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
  return { startDate, dueDate, daysRemaining, due: daysRemaining <= 0 };
}

export type RecoveryBlock = { focus: WorkoutFocus; remainingHours: number };
export type MostRecoveredWorkout = {
  day: PlannedWorkoutDay;
  focus: WorkoutFocus;
  hoursSinceLastWork?: number;
  remainingHours: number;
  ready: boolean;
  lastPerformedAt?: string;
};
export type RecoveryRecommendation = {
  day: PlannedWorkoutDay;
  date: Date;
  deferredBy?: RecoveryBlock[];
  mostRecoveredNow?: MostRecoveredWorkout;
};

export type MuscleRecoveryStatus = {
  focus: WorkoutFocus;
  state: 'recovering' | 'ready' | 'untrained';
  hoursSinceLastWork?: number;
  remainingHours: number;
  inNextWorkout: boolean;
};

function workoutFocusGroups(exercises: PlannedWorkoutDay['exercises']): WorkoutFocus[] {
  return [...new Set(exercises.flatMap(exercise => [exercise.focus, ...secondaryExerciseRegions(exercise.name)]))];
}

/** Summarizes recovery for the muscle groups represented in the current plan. */
export function muscleRecoverySnapshot(
  days: PlannedWorkoutDay[],
  sessions: WorkoutSession[],
  now = new Date(),
  nextWorkout?: PlannedWorkoutDay,
): MuscleRecoveryStatus[] {
  const lastWorkByFocus = new Map<WorkoutFocus, number>();
  for (const session of sessions) {
    for (const set of session.sets) {
      if (set.kind === 'warmup') continue;
      const exercise = session.exercises[set.exerciseIndex];
      const completedAt = Date.parse(set.completedAt);
      if (!exercise || !Number.isFinite(completedAt)) continue;
      for (const focus of [exercise.focus, ...secondaryExerciseRegions(exercise.name)]) {
        lastWorkByFocus.set(focus, Math.max(lastWorkByFocus.get(focus) || 0, completedAt));
      }
    }
  }

  const nextWorkoutGroups = new Set(nextWorkout ? workoutFocusGroups(nextWorkout.exercises) : []);
  const groups = [...new Set(days.flatMap(day => workoutFocusGroups(day.exercises)))];
  const minimumHours = MINIMUM_MUSCLE_RECOVERY_HOURS;
  return groups.map((focus): MuscleRecoveryStatus => {
    const lastWorkedAt = lastWorkByFocus.get(focus);
    if (lastWorkedAt === undefined) {
      return { focus, state: 'untrained', remainingHours: 0, inNextWorkout: nextWorkoutGroups.has(focus) };
    }
    const hoursSinceLastWork = Math.max(0, (now.getTime() - lastWorkedAt) / (60 * 60 * 1000));
    const remainingHours = Math.max(0, Math.ceil(minimumHours - hoursSinceLastWork));
    return {
      focus,
      state: remainingHours > 0 ? 'recovering' : 'ready',
      hoursSinceLastWork: Math.floor(hoursSinceLastWork),
      remainingHours,
      inNextWorkout: nextWorkoutGroups.has(focus),
    };
  }).sort((a, b) => {
    const order = { recovering: 0, ready: 1, untrained: 2 };
    return order[a.state] - order[b.state] || b.remainingHours - a.remainingHours;
  });
}

/**
 * Selects the workout whose tracked focus groups are most recovered, without
 * associating split slots with calendar weekdays. This is a planning heuristic,
 * not a measurement of physiological readiness.
 */
export function nextRecoveryReadyWorkout(
  days: PlannedWorkoutDay[],
  sessions: WorkoutSession[],
  now = new Date(),
): RecoveryRecommendation | undefined {
  const lastWorkByFocus = new Map<WorkoutFocus, number>();
  for (const session of sessions) {
    for (const set of session.sets) {
      if (set.kind === 'warmup') continue;
      const exercise = session.exercises[set.exerciseIndex];
      const completedAt = Date.parse(set.completedAt);
      if (!exercise || !Number.isFinite(completedAt)) continue;
      for (const focus of [exercise.focus, ...secondaryExerciseRegions(exercise.name)]) {
        lastWorkByFocus.set(focus, Math.max(lastWorkByFocus.get(focus) || 0, completedAt));
      }
    }
  }

  const recoveryMs = MINIMUM_MUSCLE_RECOVERY_HOURS * 60 * 60 * 1000;
  const lastSplitUsedAt = new Map<number, number>();
  for (const session of sessions) {
    if (!session.finishedAt || !session.sets.some(set => set.kind !== 'warmup')) continue;
    const finishedAt = Date.parse(session.finishedAt);
    if (!Number.isFinite(finishedAt)) continue;
    // Quick workouts use the current calendar weekday, which can coincide
    // with a planned split by chance. They count toward muscle recovery above,
    // but must not mark that planned split as completed.
    if (session.title.trim().toLocaleLowerCase('pt-BR').startsWith('treino avulso')) continue;
    // Titles identify split slots independently of the calendar date. The
    // weekday field remains a fallback for sessions created before titles
    // were persisted consistently.
    const matchingDays = days.filter(day => day.title === session.title);
    const splitDays = matchingDays.length ? matchingDays : days.filter(day => day.weekday === session.weekday);
    for (const day of splitDays) lastSplitUsedAt.set(day.weekday, Math.max(lastSplitUsedAt.get(day.weekday) || 0, finishedAt));
  }
  let deferredBy: RecoveryBlock[] | undefined;
  const focusHours = (focus: WorkoutFocus) => {
    const last = lastWorkByFocus.get(focus);
    return last === undefined ? undefined : Math.max(0, (now.getTime() - last) / (60 * 60 * 1000));
  };
  const rankedDays = days.filter(day => day.exercises.length > 0).map(day => {
    const focusGroups = workoutFocusGroups(day.exercises);
    const measured = focusGroups.map(focus => ({ focus, hours: focusHours(focus) })).filter((item): item is { focus: WorkoutFocus; hours: number } => item.hours !== undefined);
    const leastRecovered = measured.sort((a, b) => a.hours - b.hours)[0];
    const hoursSinceLastWork = leastRecovered?.hours;
    const focus = leastRecovered?.focus || focusGroups[0];
    return {
      day,
      focus,
      ...(hoursSinceLastWork !== undefined ? { hoursSinceLastWork } : {}),
      remainingHours: hoursSinceLastWork === undefined ? 0 : Math.max(0, Math.ceil(MINIMUM_MUSCLE_RECOVERY_HOURS - hoursSinceLastWork)),
      ready: focusGroups.every(group => { const hours = focusHours(group); return hours === undefined || hours >= MINIMUM_MUSCLE_RECOVERY_HOURS; }),
      score: hoursSinceLastWork ?? Number.POSITIVE_INFINITY,
      lastUsedAt: lastSplitUsedAt.get(day.weekday) || 0,
    };
  });
  // Once a split is recovered, prioritize the workout that has gone longest
  // without being performed. Muscle-group freshness is only a tie-breaker;
  // otherwise a recently used split can outrank an older untouched split.
  const oldestSplitFirst = (a: typeof rankedDays[number], b: typeof rankedDays[number]) =>
    a.lastUsedAt - b.lastUsedAt || b.score - a.score;
  const readyDay = rankedDays.filter(item => item.ready).sort(oldestSplitFirst)[0];
  // If no split is fully recovered, honor the user's fallback rule: choose
  // the split that has gone longest without a completed session, rather than
  // the split whose least-recovered muscle happens to have a larger score.
  const mostRecoveredNow = readyDay || rankedDays.slice().sort(oldestSplitFirst)[0];
  if (!mostRecoveredNow) return undefined;
  const recommendation = {
    ...mostRecoveredNow,
    ...(mostRecoveredNow.lastUsedAt ? { lastPerformedAt: new Date(mostRecoveredNow.lastUsedAt).toISOString() } : {}),
  };
  if (mostRecoveredNow.ready) return { day: mostRecoveredNow.day, date: now, mostRecoveredNow: recommendation };

  const remainingMs = Math.max(0, ...workoutFocusGroups(mostRecoveredNow.day.exercises).map(focus => {
    const last = lastWorkByFocus.get(focus);
    return last === undefined ? 0 : recoveryMs - (now.getTime() - last);
  }));
  deferredBy = workoutFocusGroups(mostRecoveredNow.day.exercises).flatMap(focus => {
    const last = lastWorkByFocus.get(focus);
    if (last === undefined) return [];
    const hours = Math.ceil((recoveryMs - (now.getTime() - last)) / (60 * 60 * 1000));
    return hours > 0 ? [{ focus, remainingHours: hours }] : [];
  });
  return { day: mostRecoveredNow.day, date: new Date(now.getTime() + remainingMs), deferredBy, mostRecoveredNow: recommendation };
}
