import { validateBodyMeasures, type BodyMeasure } from './body-progress';
import { validateCardio, type CardioEntry } from './cardio';
import { validateWorkoutTargets, type WorkoutTarget } from './workout-targets';
import { validateWorkoutSessions, type WorkoutSession } from './workout-session';
export const workoutGoals = [
  { value: 'hypertrophy', label: 'Ganho de massa muscular' },
  { value: 'fat_loss', label: 'Perda de peso e condicionamento' },
  { value: 'strength', label: 'Força' },
  { value: 'wellbeing', label: 'Saúde e disposição' },
] as const;
export type WorkoutGoal = typeof workoutGoals[number]['value'];
export const workoutFocusAreas = [
  { value: 'chest', label: 'Peito' }, { value: 'back', label: 'Costas' },
  { value: 'shoulders', label: 'Ombros' }, { value: 'arms', label: 'Braços' },
  { value: 'legs', label: 'Pernas' }, { value: 'glutes', label: 'Glúteos' },
  { value: 'core', label: 'Abdômen e core' },
] as const;
export type WorkoutFocus = typeof workoutFocusAreas[number]['value'];
export type TrainingProfile = {
  goal: WorkoutGoal;
  weightKg?: number;
  heightCm?: number;
  frequency: number;
  weekdays: number[];
  setup: 'full_gym' | 'home_weights' | 'bodyweight' | 'studio';
  focus: WorkoutFocus[];
  experience: 'beginner' | 'intermediate' | 'advanced';
  limitations?: string;
  equipment?:string[];
  excludedExercises?:string[];
  minutes?:number;
};
export type CustomExercise = { id:string; name:string; focus:WorkoutFocus; equipment:string; primary:string; secondary:string; instructions:string[]; imageDataUrl?:string; source:'user'; category:'strength'; level:'beginner'|'intermediate'|'advanced'; hasImages:boolean };
export type PlannedExercise = { name: string; focus: WorkoutFocus; sets: number; reps: string; restSeconds: number; loadKg?: number; customExerciseId?:string };
export type PlannedWorkoutDay = { weekday: number; title: string; focus: WorkoutFocus[]; exercises: PlannedExercise[] };
export type CardioSettings = { weeklyDaysTarget: number; weeklyMinutesTarget: number };
export type TrainingPlan = { schema_version: 1; workoutReminders?: boolean; cardioOnly?: boolean; cardioSettings?: CardioSettings; sessions?: WorkoutSession[]; targets?: WorkoutTarget[]; cardio?: CardioEntry[]; measures?: BodyMeasure[]; customExercises?:CustomExercise[]; profile: TrainingProfile; split: string; days: PlannedWorkoutDay[]; generatedAt: string };

export function normalizeCustomExerciseDraft(exercise:CustomExercise,fallbackFocus?:WorkoutFocus):CustomExercise{
  const focus=workoutFocusAreas.some(area=>area.value===exercise.focus)?exercise.focus:fallbackFocus||'legs';
  const focusName=workoutFocusAreas.find(area=>area.value===focus)?.label||'Músculos';
  const validId=typeof exercise.id==='string'&&/^(?:custom-[\da-f-]{36}|custom-tuudo-\d{8}-\d+)$/i.test(exercise.id);
  const validLevel=['beginner','intermediate','advanced'].includes(exercise.level);
  return {...exercise,id:validId?exercise.id:`custom-${crypto.randomUUID()}`,name:typeof exercise.name==='string'?exercise.name.trim().slice(0,100):'Exercício personalizado',focus,equipment:typeof exercise.equipment==='string'?exercise.equipment.trim().slice(0,100):'',primary:typeof exercise.primary==='string'?exercise.primary.trim().slice(0,100)||focusName:focusName,secondary:typeof exercise.secondary==='string'?exercise.secondary.trim().slice(0,100):'',instructions:Array.isArray(exercise.instructions)?exercise.instructions.filter((line):line is string=>typeof line==='string').map(line=>line.trim().slice(0,1200)).filter(Boolean).slice(0,5):[],source:'user',category:'strength',level:validLevel?exercise.level:'intermediate',hasImages:typeof exercise.hasImages==='boolean'?exercise.hasImages:false};
}

export const maxCustomExercisePhotoDataChars=6_000_000;
export function countCustomExercisePhotoData(exercises:readonly Pick<CustomExercise,'imageDataUrl'>[]){return exercises.reduce((total,exercise)=>total+(exercise.imageDataUrl?.length||0),0);}
export function assertCustomExercisePhotoLimit(previous:readonly Pick<CustomExercise,'imageDataUrl'>[],next:readonly Pick<CustomExercise,'imageDataUrl'>[]){
  const before=countCustomExercisePhotoData(previous),after=countCustomExercisePhotoData(next);
  if(after>maxCustomExercisePhotoDataChars&&after>before)throw new Error('As fotos da biblioteca ocupam muito espaço. Reduza o tamanho ou remova uma foto antes de adicionar outra; você ainda pode substituir fotos existentes.');
}

export function createCardioOnlyPlan(now=new Date()):TrainingPlan {
  const weekday=now.getDay();
  return {schema_version:1,cardioOnly:true,cardioSettings:{weeklyDaysTarget:3,weeklyMinutesTarget:90},profile:{goal:'wellbeing',frequency:1,weekdays:[weekday],setup:'bodyweight',focus:[],experience:'beginner'},split:'Atividades cardiovasculares',days:[{weekday,title:'Cardio',focus:[],exercises:[]}],generatedAt:now.toISOString()};
}

const labels = new Map<WorkoutFocus, string>(workoutFocusAreas.map(item => [item.value, item.label]));
const groups: WorkoutFocus[] = ['legs', 'glutes', 'chest', 'back', 'shoulders', 'arms', 'core'];
const exerciseBySetup: Record<TrainingProfile['setup'], Record<WorkoutFocus, string[]>> = {
  full_gym: {
    chest: ['Supino na máquina', 'Supino com halteres', 'Crucifixo na máquina'],
    back: ['Puxada frontal', 'Remada sentada', 'Remada unilateral com halter'],
    shoulders: ['Desenvolvimento na máquina', 'Elevação lateral', 'Face pull'],
    arms: ['Rosca com halteres', 'Tríceps na polia', 'Rosca na máquina'],
    legs: ['Leg press', 'Agachamento guiado', 'Mesa flexora'],
    glutes: ['Elevação pélvica', 'Abdução de quadril', 'Extensão de quadril na polia'],
    core: ['Prancha', 'Dead bug', 'Abdominal na máquina'],
  },
  home_weights: {
    chest: ['Supino com halteres no chão', 'Flexão inclinada', 'Crucifixo com halteres'],
    back: ['Remada unilateral com halter', 'Remada com elástico', 'Pullover com halter'],
    shoulders: ['Desenvolvimento com halteres', 'Elevação lateral', 'Elevação posterior'],
    arms: ['Rosca com halteres', 'Tríceps acima da cabeça', 'Rosca martelo'],
    legs: ['Agachamento goblet', 'Afundo apoiado', 'Levantamento romeno com halteres'],
    glutes: ['Elevação pélvica', 'Ponte de glúteos', 'Abdução com elástico'],
    core: ['Prancha', 'Dead bug', 'Bird dog'],
  },
  bodyweight: {
    chest: ['Flexão na parede ou inclinada', 'Flexão com joelhos apoiados', 'Flexão controlada'],
    back: ['Superman controlado', 'Anjo reverso deitado', 'Elevação em Y deitado'],
    shoulders: ['Flexão inclinada', 'Deslizamento na parede', 'Elevação em Y deitado'],
    arms: ['Flexão fechada inclinada', 'Flexão na parede', 'Tríceps isométrico na parede'],
    legs: ['Sentar e levantar da cadeira', 'Agachamento curto', 'Afundo com apoio'],
    glutes: ['Ponte de glúteos', 'Elevação pélvica', 'Abdução de quadril deitado'],
    core: ['Dead bug', 'Bird dog', 'Prancha inclinada'],
  },
  studio: {
    chest: ['Press de peito', 'Flexão inclinada', 'Crucifixo com elástico'],
    back: ['Remada sentada', 'Puxada com elástico', 'Remada unilateral'],
    shoulders: ['Desenvolvimento leve', 'Elevação lateral', 'Face pull com elástico'],
    arms: ['Rosca com halteres', 'Tríceps com elástico', 'Rosca martelo'],
    legs: ['Agachamento guiado', 'Leg press', 'Mesa flexora'],
    glutes: ['Elevação pélvica', 'Abdução de quadril', 'Ponte de glúteos'],
    core: ['Prancha', 'Dead bug', 'Abdominal controlado'],
  },
};
export const trainingDayLabel = (index: number) => `Treino ${String.fromCharCode(65 + index)}`;
const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function createTrainingPlan(profile: TrainingProfile, generatedAt = new Date().toISOString()): TrainingPlan {
  const count = profile.frequency;
  const splitByFrequency: Record<number, { split: string; names: string[]; targets: WorkoutFocus[][] }> = {
    2: { split: 'Corpo inteiro · 2 dias', names: ['Corpo inteiro A', 'Corpo inteiro B'], targets: [groups, groups] },
    3: { split: 'Corpo inteiro · 3 dias', names: ['Corpo inteiro A', 'Corpo inteiro B', 'Corpo inteiro C'], targets: [groups, groups, groups] },
    4: { split: 'Superior e inferior · 4 dias', names: ['Superior A', 'Inferior A', 'Superior B', 'Inferior B'], targets: [['chest', 'back', 'shoulders', 'arms', 'core'], ['legs', 'glutes', 'core'], ['chest', 'back', 'shoulders', 'arms'], ['legs', 'glutes', 'core']] },
    5: { split: 'Divisão equilibrada · 5 dias', names: ['Empurrar', 'Puxar', 'Pernas', 'Superior', 'Inferior'], targets: [['chest', 'shoulders', 'arms'], ['back', 'arms', 'core'], ['legs', 'glutes', 'core'], ['chest', 'back', 'shoulders'], ['legs', 'glutes']] },
    6: { split: 'Empurrar, puxar e pernas · 6 treinos por semana', names: ['Empurrar A', 'Puxar A', 'Pernas A', 'Empurrar B', 'Puxar B', 'Pernas B'], targets: [['chest', 'shoulders', 'arms'], ['back', 'arms', 'core'], ['legs', 'glutes', 'core'], ['chest', 'shoulders', 'arms'], ['back', 'arms', 'core'], ['legs', 'glutes', 'core']] },
    7: { split: 'Divisão equilibrada · 7 treinos por semana', names: ['Empurrar A', 'Puxar A', 'Pernas A', 'Empurrar B', 'Puxar B', 'Pernas B', 'Acessórios e core'], targets: [['chest', 'shoulders', 'arms'], ['back', 'arms', 'core'], ['legs', 'glutes', 'core'], ['chest', 'shoulders', 'arms'], ['back', 'arms', 'core'], ['legs', 'glutes', 'core'], ['core', 'arms']] },
  };
  const template = splitByFrequency[count];
  if (!template || count < 2 || count > 7) throw new Error('Escolha uma frequência de 2 a 7 treinos por semana.');
  const sets = profile.experience === 'beginner' ? 2 : profile.experience === 'advanced' ? 4 : 3;
  const reps = profile.goal === 'strength' ? '5–8' : profile.goal === 'hypertrophy' ? '8–12' : '8–15';
  const restSeconds = profile.goal === 'strength' ? 120 : 90;
  const days = Array.from({ length: count }, (_, index) => {
    const weekday = profile.weekdays[index];
    const targets = template.targets[index];
    const priorities = targets.filter(item => profile.focus.includes(item));
    const orderedTargets = [...priorities, ...targets.filter(item => !priorities.includes(item))];
    const dayFocus = [...new Set(orderedTargets)];
    const exercises = dayFocus.map((area, exerciseIndex) => ({
      name: exerciseBySetup[profile.setup][area][(index + exerciseIndex) % exerciseBySetup[profile.setup][area].length],
      focus: area,
      sets: priorities.includes(area) ? sets + 1 : sets,
      reps,
      restSeconds,
    }));
    return { weekday, title: template.names[index], focus: dayFocus, exercises };
  });
  return { schema_version: 1, profile: { ...profile, focus: [...profile.focus], weekdays: days.map(day => day.weekday) }, split: template.split, days, generatedAt };
}

export function validateTrainingPlan(value: unknown): TrainingPlan {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('O planejamento de treino está inválido.');
  const plan = value as Partial<TrainingPlan>;
  const p = plan.profile;
  if (plan.schema_version !== 1 || !p || !['hypertrophy', 'fat_loss', 'strength', 'wellbeing'].includes(p.goal) || !Number.isInteger(p.frequency) || p.frequency! < 1 || p.frequency! > 7 || !Array.isArray(p.weekdays) || p.weekdays.length !== p.frequency || new Set(p.weekdays).size !== p.frequency || p.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || !['full_gym', 'home_weights', 'bodyweight', 'studio'].includes(p.setup) || !['beginner', 'intermediate', 'advanced'].includes(p.experience) || !Array.isArray(p.focus) || p.focus.length > workoutFocusAreas.length || !p.focus.every(item => workoutFocusAreas.some(area => area.value === item)) || new Set(p.focus).size !== p.focus.length || typeof plan.split !== 'string' || plan.split.length > 100 || !Array.isArray(plan.days) || plan.days.length !== p.frequency || !Number.isFinite(Date.parse(plan.generatedAt || ''))) throw new Error('O perfil ou a divisão de treinos está inválido.');
  for (const number of [p.weightKg, p.heightCm]) if (number !== undefined && (!Number.isFinite(number) || number <= 0)) throw new Error('Peso e altura devem ser valores positivos.');
  if (p.limitations !== undefined && (typeof p.limitations !== 'string' || p.limitations.length > 500)) throw new Error('A observação sobre limitações físicas está muito longa.');
  for(const list of [p.equipment,p.excludedExercises])if(list!==undefined&&(!Array.isArray(list)||list.length>100||list.some(item=>typeof item!=='string'||!item.trim()||item.length>100)))throw new Error('Preferências de equipamentos ou exercícios inválidas.');
  if(p.minutes!==undefined&&(!Number.isInteger(p.minutes)||p.minutes<10||p.minutes>120))throw new Error('O tempo disponível deve estar entre 10 e 120 minutos.');
  const customExercises=plan.customExercises||[];
  if(plan.customExercises!==undefined&&!Array.isArray(plan.customExercises)||customExercises.length>200)throw new Error('A biblioteca pessoal de exercícios está inválida.');
  const customExerciseIds=new Set<string>();
  for(const exercise of customExercises){
    if(!exercise||typeof exercise.id!=='string'||!(/^(?:custom-[\da-f-]{36}|custom-tuudo-\d{8}-\d+)$/i.test(exercise.id))||customExerciseIds.has(exercise.id)||typeof exercise.name!=='string'||!exercise.name.trim()||exercise.name.length>100||!workoutFocusAreas.some(area=>area.value===exercise.focus)||typeof exercise.equipment!=='string'||exercise.equipment.length>100||typeof exercise.primary!=='string'||!exercise.primary.trim()||exercise.primary.length>100||typeof exercise.secondary!=='string'||exercise.secondary.length>100||!Array.isArray(exercise.instructions)||exercise.instructions.length>5||exercise.instructions.some(line=>typeof line!=='string'||line.length>1200)||exercise.source!=='user'||exercise.category!=='strength'||!['intermediate','beginner','advanced'].includes(exercise.level)||exercise.hasImages!==false&&exercise.hasImages!==true)throw new Error('Confira os dados dos exercícios personalizados.');
    if(exercise.imageDataUrl!==undefined&& (typeof exercise.imageDataUrl!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(exercise.imageDataUrl)||exercise.imageDataUrl.length>120000))throw new Error('A foto do exercício é inválida ou muito grande.');
    customExerciseIds.add(exercise.id);
  }
  for (const day of plan.days) {
    if (!Number.isInteger(day.weekday) || day.weekday < 0 || day.weekday > 6 || typeof day.title !== 'string' || day.title.length > 100 || !Array.isArray(day.focus) || !day.focus.every(item => workoutFocusAreas.some(area => area.value === item)) || !Array.isArray(day.exercises) || day.exercises.length > 12) throw new Error('Há dias ou exercícios inválidos no planejamento.');
    for (const exercise of day.exercises) if (typeof exercise.name !== 'string' || exercise.name.length > 100 || !workoutFocusAreas.some(area => area.value === exercise.focus) || !Number.isInteger(exercise.sets) || exercise.sets < 1 || exercise.sets > 8 || typeof exercise.reps !== 'string' || exercise.reps.length > 20 || !Number.isInteger(exercise.restSeconds) || exercise.restSeconds < 0 || exercise.restSeconds > 600 || exercise.customExerciseId!==undefined&&!customExerciseIds.has(exercise.customExerciseId)) throw new Error('Há exercícios inválidos no planejamento.');
  }
  if (new Set(plan.days.map(day => day.weekday)).size !== plan.days.length || plan.days.some(day => !p.weekdays.includes(day.weekday))) throw new Error('Os dias planejados não correspondem aos dias escolhidos.');
  if (plan.sessions !== undefined) validateWorkoutSessions(plan.sessions);
  if(plan.cardioOnly!==undefined&&typeof plan.cardioOnly!=='boolean')throw new Error('Tipo de planejamento inválido.');
  if(plan.cardioSettings!==undefined&&(!Number.isInteger(plan.cardioSettings.weeklyDaysTarget)||plan.cardioSettings.weeklyDaysTarget<1||plan.cardioSettings.weeklyDaysTarget>7||!Number.isInteger(plan.cardioSettings.weeklyMinutesTarget)||plan.cardioSettings.weeklyMinutesTarget<1||plan.cardioSettings.weeklyMinutesTarget>2000))throw new Error('Confira as metas semanais de cardio.');
  if (plan.targets !== undefined) validateWorkoutTargets(plan.targets);
  if (plan.cardio !== undefined) validateCardio(plan.cardio);
  if (plan.measures !== undefined) validateBodyMeasures(plan.measures);
  for(const day of plan.days) for(const exercise of day.exercises) if(exercise.loadKg!==undefined&&(!Number.isFinite(exercise.loadKg)||exercise.loadKg<0||exercise.loadKg>2000))throw new Error('Carga planejada inválida.');
  if(plan.workoutReminders!==undefined&&typeof plan.workoutReminders!=='boolean')throw new Error('Preferência de avisos inválida.');
  return plan as TrainingPlan;
}

export const weekdayLabel = (weekday: number) => dayNames[weekday] || '';
export const focusLabel = (focus: WorkoutFocus) => labels.get(focus) || focus;
