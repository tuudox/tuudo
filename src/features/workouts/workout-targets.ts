import type { CardioEntry } from './cardio';
import {measureFields,type BodyMeasure} from './body-progress';
import type { WorkoutSession } from './workout-session';

export type WorkoutTarget = {id:string;weekly?:boolean;measurementField?:typeof measureFields[number][0];archived?:boolean;type:'workouts'|'load'|'cardio_minutes'|'cardio_distance'|'measurement';start:string;deadline:string;initial:number;target:number;exercise?:string;minimumReps?:number};
export function workoutTargetTitle(goal:WorkoutTarget){
  if(goal.type==='workouts')return `Completar ${goal.target} treinos`;
  if(goal.type==='cardio_minutes')return `Completar ${goal.target} minutos de cardio`;
  if(goal.type==='cardio_distance')return `Completar ${goal.target} km de cardio`;
  if(goal.type==='measurement')return `Atingir ${goal.target} em ${measureFields.find(([key])=>key===goal.measurementField)?.[1]}`;
  return `${goal.exercise}: atingir ${goal.target} kg`;
}
export function validateWorkoutTargets(value:unknown):asserts value is WorkoutTarget[] {
  const date=(input:unknown):input is string=>typeof input==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input)&&Number.isFinite(Date.parse(`${input}T12:00:00Z`))&&new Date(`${input}T12:00:00Z`).toISOString().slice(0,10)===input;
  if(!Array.isArray(value)||value.length>100)throw new Error('A lista de metas está inválida (máximo de 100).');
  const ids=new Set<string>();
  for(const goal of value as WorkoutTarget[]){
    if(!goal||typeof goal.id!=='string'||!goal.id||ids.has(goal.id)||!['workouts','load','cardio_minutes','cardio_distance','measurement'].includes(goal.type)||!date(goal.start)||!date(goal.deadline)||goal.start>goal.deadline||!Number.isFinite(goal.initial)||goal.initial<0||!Number.isFinite(goal.target)||(goal.type==='measurement'?goal.target===goal.initial:goal.target<=goal.initial)||goal.target>10000)throw new Error('Confira o período, o valor inicial e o alvo da meta.');
    if(['cardio_minutes','cardio_distance'].includes(goal.type)&&goal.initial!==0)throw new Error('A meta de cardio começa em zero.');
    if(goal.type==='workouts'&&(!Number.isInteger(goal.target)||goal.initial!==0))throw new Error('A meta de treinos precisa ter quantidade inteira e começar em zero.');
    if(goal.type==='load'&&(typeof goal.exercise!=='string'||!goal.exercise.trim()||goal.exercise.length>100||!Number.isInteger(goal.minimumReps)||goal.minimumReps!<1||goal.minimumReps!>1000||goal.target>2000))throw new Error('Escolha um exercício e a quantidade mínima de repetições.');
    if(goal.archived!==undefined&&typeof goal.archived!=='boolean')throw new Error('Situação da meta inválida.');
    if(goal.type==='measurement'&&(!measureFields.some(([key])=>key===goal.measurementField)||goal.initial<=0||goal.target<=0||goal.target>700))throw new Error('Confira a medida inicial e o alvo.');
    if(goal.weekly!==undefined&&(typeof goal.weekly!=='boolean'||goal.weekly&&!['workouts','cardio_minutes','cardio_distance'].includes(goal.type)))throw new Error('Recorrência inválida.');
    ids.add(goal.id);
  }
}

export function targetProgress(goal:WorkoutTarget,sessions:WorkoutSession[],today:string,cardio:CardioEntry[]=[],measures:BodyMeasure[]=[]){
  let current=goal.initial;
  let start=goal.start,end=goal.deadline;
  if(goal.weekly&&today>=start){const date=new Date((today>goal.deadline?goal.deadline:today)+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));const monday=date.toISOString().slice(0,10);date.setUTCDate(date.getUTCDate()+6);start=monday>start?monday:start;end=date.toISOString().slice(0,10)<end?date.toISOString().slice(0,10):end;}
  if(goal.type==='measurement'){const latest=measures.filter(item=>item.date>=start&&item.date<=end&&item.date<=today&&item[goal.measurementField!]!==undefined).slice().sort((a,b)=>b.date.localeCompare(a.date))[0];if(latest)current=latest[goal.measurementField!]!;}
  if(goal.type==='cardio_minutes'||goal.type==='cardio_distance')current=cardio.filter(item=>item.date>=start&&item.date<=end&&item.date<=today).reduce((sum,item)=>sum+(goal.type==='cardio_distance'?(item.distanceKm||0):item.minutes),0);
  for(const session of ['cardio_minutes','cardio_distance','measurement'].includes(goal.type)?[]:sessions){
    if(!session.finishedAt)continue;
    const eligible=session.sets.filter(set=>{
      const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(set.completedAt));
      return set.kind!=='warmup'&&date>=start&&date<=end&&date<=today;
    });
    if(goal.type==='workouts'){if(eligible.length)current++;}
    else for(const set of eligible)if(set.unit==='reps'&&set.value>=goal.minimumReps!&&session.exercises[set.exerciseIndex]?.name===goal.exercise)current=Math.max(current,set.loadKg);
  }
  const percent=Math.max(0,Math.min(100,100*(current-goal.initial)/(goal.target-goal.initial)));
  return {current,percent,status:percent>=100?'Alcançada':today<goal.start?'Ainda não iniciada':today>goal.deadline?'Prazo encerrado':'Em andamento'};
}
