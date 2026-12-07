import { test, expect } from '@playwright/test';
import { assertCustomExercisePhotoLimit, createCardioOnlyPlan, createTrainingPlan, maxCustomExercisePhotoDataChars, normalizeCustomExerciseDraft, validateTrainingPlan } from '../src/features/workouts/workout-plan';

const profile = {
  goal: 'strength' as const,
  frequency: 4,
  weekdays: [1, 2, 4, 6],
  setup: 'home_weights' as const,
  focus: ['back', 'legs'] as const,
  experience: 'intermediate' as const,
};

test('creates a four-workout upper/lower sequence on the selected weekdays', () => {
  const plan = createTrainingPlan({ ...profile, focus: [...profile.focus] }, '2026-10-18T00:00:00.000Z');
  expect(plan.split).toBe('Superior e inferior · 4 dias');
  expect(plan.days.map(day => day.weekday)).toEqual(profile.weekdays);
  expect(plan.days[0].exercises.every(exercise => exercise.sets >= 3 && exercise.reps === '5–8')).toBe(true);
  expect(validateTrainingPlan(plan)).toEqual(plan);
});

test('creates a valid cardio-only activity plan without a fake strength workout',()=>{
  const plan=createCardioOnlyPlan(new Date('2026-10-20T12:00:00Z'));
  expect(plan.cardioOnly).toBe(true);
  expect(plan.days[0].exercises).toEqual([]);
  expect(plan.cardioSettings).toEqual({weeklyDaysTarget:3,weeklyMinutesTarget:90});
  expect(validateTrainingPlan(plan)).toEqual(plan);
});

test('bodyweight plan uses exercises that need no weights or extra equipment', () => {
  const plan = createTrainingPlan({ ...profile, frequency: 3, weekdays: [1, 3, 5], setup: 'bodyweight', focus: [] }, '2026-10-18T00:00:00.000Z');
  expect(plan.days.flatMap(day => day.exercises).some(exercise => /elástico|halter|polia|máquina/i.test(exercise.name))).toBe(false);
});

test('honors every selected priority and accepts more than three regions', () => {
  const plan = createTrainingPlan({ ...profile, focus: ['chest', 'back', 'legs', 'glutes'] });
  expect(validateTrainingPlan(plan)).toEqual(plan);
  for (const day of plan.days) {
    for (const exercise of day.exercises) {
      expect(exercise.sets).toBe(plan.profile.focus.includes(exercise.focus) ? 4 : 3);
    }
  }
});

test('whole body uses a balanced plan without extra priority sets', () => {
  const plan = createTrainingPlan({ ...profile, focus: [] });
  expect(validateTrainingPlan(plan)).toEqual(plan);
  expect(plan.days.flatMap(day => day.exercises).every(exercise => exercise.sets === 3)).toBe(true);
  expect(new Set(plan.days.flatMap(day => day.focus)).size).toBe(7);
});

test('persists user-created exercises with photo and description in the plan',()=>{
  const plan=createTrainingPlan({...profile,focus:[...profile.focus]},'2026-10-18T00:00:00.000Z');
  const custom={id:'custom-123e4567-e89b-12d3-a456-426614174000',name:'Puxada da minha academia',focus:'back' as const,equipment:'Máquina',primary:'Costas',secondary:'',instructions:['Puxe a barra até o peito com controle.'],imageDataUrl:'data:image/jpeg;base64,AA==',source:'user' as const,category:'strength' as const,level:'intermediate' as const,hasImages:false as const};
  plan.customExercises=[custom];
  plan.days[0].exercises.push({name:custom.name,focus:'back',sets:3,reps:'8–12',restSeconds:90,customExerciseId:custom.id});
  expect(validateTrainingPlan(plan).customExercises?.[0]).toEqual(custom);
  expect(()=>validateTrainingPlan({...plan,customExercises:[{...custom,imageDataUrl:'https://example.com/image.jpg'}]})).toThrow('foto do exercício');
});

test('loads legacy custom exercise IDs and metadata saved in older app versions',()=>{
  const plan=createTrainingPlan({...profile,focus:[...profile.focus]},'2026-10-18T00:00:00.000Z');
  const legacy={id:'custom-tuudo-20261022-3',name:'Puxada frontal',focus:'back' as const,equipment:'Polia alta',primary:'Costas',secondary:'',instructions:['Puxe a barra em direção ao peito.'],imageDataUrl:'data:image/jpeg;base64,AA==',source:'user' as const,category:'strength' as const,level:'beginner' as const,hasImages:true};
  plan.customExercises=[legacy];
  plan.days[0].exercises.push({name:legacy.name,focus:'back',sets:3,reps:'8–12',restSeconds:90,customExerciseId:legacy.id});
  expect(validateTrainingPlan(JSON.parse(JSON.stringify(plan))).customExercises?.[0]).toEqual(legacy);
});

test('allows replacing and adding small photos after the old 40-photo limit',()=>{
  const plan=createTrainingPlan({...profile,focus:[...profile.focus]},'2026-10-18T00:00:00.000Z');
  const template={name:'Exercício pessoal',focus:'back' as const,equipment:'Máquina',primary:'Costas',secondary:'',instructions:[],imageDataUrl:'data:image/jpeg;base64,AA==',source:'user' as const,category:'strength' as const,level:'intermediate' as const,hasImages:false};
  plan.customExercises=Array.from({length:41},(_,index)=>({...template,id:`custom-123e4567-e89b-12d3-a456-${String(index).padStart(12,'0')}`}));
  expect(validateTrainingPlan(JSON.parse(JSON.stringify(plan))).customExercises).toHaveLength(41);
  const replacement=plan.customExercises.map((item,index)=>index===0?{...item,imageDataUrl:'data:image/jpeg;base64,AQ=='}:item);
  expect(()=>assertCustomExercisePhotoLimit(plan.customExercises||[],replacement)).not.toThrow();
  expect(()=>assertCustomExercisePhotoLimit(plan.customExercises||[],[...replacement,{...template,id:'custom-123e4567-e89b-12d3-a456-999999999999'}])).not.toThrow();
});

test('bounds total personal exercise photo data without counting photos',()=>{
  const atLimit=[{imageDataUrl:'x'.repeat(maxCustomExercisePhotoDataChars)}];
  expect(()=>assertCustomExercisePhotoLimit(atLimit,[{imageDataUrl:'x'.repeat(maxCustomExercisePhotoDataChars)}])).not.toThrow();
  expect(()=>assertCustomExercisePhotoLimit(atLimit,[...atLimit,{imageDataUrl:'x'}])).toThrow('ocupam muito espaço');
});

test('repairs legacy custom exercise metadata while preserving the photo',()=>{
  const plan=createTrainingPlan({...profile,focus:[...profile.focus]},'2026-10-18T00:00:00.000Z');
  const malformed={id:'legacy-id',name:' Remada personalizada ',focus:'invalid',equipment:null,primary:'',secondary:'',instructions:null,imageDataUrl:'data:image/jpeg;base64,AA==',source:'catalog',category:'other',level:'regular',hasImages:null} as unknown as import('../src/features/workouts/workout-plan').CustomExercise;
  const repaired=normalizeCustomExerciseDraft(malformed,'back');
  plan.customExercises=[repaired];
  plan.days[0].exercises.push({name:repaired.name,focus:'back',sets:3,reps:'8–12',restSeconds:90,customExerciseId:repaired.id});
  expect(validateTrainingPlan(plan).customExercises?.[0]).toMatchObject({name:'Remada personalizada',focus:'back',primary:'Costas',source:'user',category:'strength',level:'intermediate',hasImages:false,imageDataUrl:malformed.imageDataUrl});
});

test('supports a seven-workout target while keeping sequence slots separate from weekdays', () => {
  const plan = createTrainingPlan({ ...profile, frequency: 7, weekdays: [0, 1, 2, 3, 4, 5, 6] });
  expect(plan.days).toHaveLength(7);
  expect(plan.days.map(day => day.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(plan.days[6].title).toBe('Acessórios e core');
  expect(validateTrainingPlan(plan)).toEqual(plan);
});

test('rejects profile and plan day mismatches', () => {
  expect(() => createTrainingPlan({ ...profile, frequency: 8, weekdays: [1, 2] })).toThrow('2 a 7');
  const plan = createTrainingPlan({ ...profile, focus: [...profile.focus] }, '2026-10-18T00:00:00.000Z');
  plan.days[0].weekday = 0;
  expect(() => validateTrainingPlan(plan)).toThrow('não correspondem');
});

test('caps profile measures and limitations at meaningful valid values', () => {
  const plan = createTrainingPlan({ ...profile, focus: [...profile.focus], weightKg: 82, heightCm: 178, limitations: 'Evitar corrida' }, '2026-10-18T00:00:00.000Z');
  expect(validateTrainingPlan(plan).profile).toMatchObject({ weightKg: 82, heightCm: 178, limitations: 'Evitar corrida' });
  expect(() => validateTrainingPlan({ ...plan, profile: { ...plan.profile, focus: ['legs', 'legs'] } })).toThrow('inválido');
});
