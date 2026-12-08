import type { CustomExercise, WorkoutFocus } from './workout-plan';

export type LibraryExercise = {
  id: string; name: string; focus: WorkoutFocus; equipment: string;
  primary: string; secondary: string; instructions: string[]; aliases?: string[];hasImages?:boolean;sourceImagePaths?:string[];secondaryRegions?:WorkoutFocus[];category?:string;level?:string;source?:string;sourceUrl?:string;sourceAuthor?:string;license?:string;licenseUrl?:string;imageDataUrl?:string;
};

// Curadoria inicial em português. IDs e imagens: yuhonas/free-exercise-db (Unlicense).
const curatedExercises: LibraryExercise[] = [
  { id:'Dumbbell_Bench_Press', name:'Supino com halteres', aliases:['Supino Inclinado com Halteres','Supino inclinado (halteres)','Supino inclinado com halter'], focus:'chest', equipment:'Halteres e banco', primary:'Peitoral', secondary:'Ombros e tríceps', instructions:['Deite no banco com os pés apoiados e os halteres ao lado do peito.','Empurre os halteres para cima, mantendo os punhos alinhados.','Desça devagar até a posição inicial, sem perder o controle.'] },
  { id:'Pushups', name:'Flexão de braços', focus:'chest', equipment:'Peso corporal', primary:'Peitoral', secondary:'Ombros e tríceps', instructions:['Apoie mãos e pontas dos pés no chão, mantendo o corpo alinhado.','Flexione os cotovelos e aproxime o peito do chão.','Empurre o chão para retornar, sem deixar o quadril cair.'] },
  { id:'Barbell_Bench_Press', name:'Supino reto com barra', focus:'chest', equipment:'Barra e banco', primary:'Peitoral', secondary:'Ombros e tríceps', instructions:['Deite no banco e apoie os pés no chão.','Desça a barra com controle até a linha do peito.','Empurre a barra para cima sem perder a estabilidade.'], hasImages:false },
  { id:'Incline_Dumbbell_Press', name:'Supino inclinado com halteres', focus:'chest', equipment:'Halteres e banco inclinado', primary:'Peitoral', secondary:'Ombros e tríceps', instructions:['Ajuste o banco em uma inclinação confortável.','Desça os halteres ao lado do peito com controle.','Empurre para cima mantendo os punhos alinhados.'], hasImages:false },
  { id:'Machine_Chest_Press', name:'Press de peito na máquina', focus:'chest', equipment:'Máquina', primary:'Peitoral', secondary:'Tríceps e ombros', instructions:['Ajuste o banco para manter as alças na altura do peito.','Empurre as alças sem travar os cotovelos.','Retorne devagar até a posição inicial.'], hasImages:false },
  { id:'Cable_Crossover', name:'Crucifixo na polia', focus:'chest', equipment:'Polia', primary:'Peitoral', secondary:'Ombros', instructions:['Posicione as polias na altura dos ombros.','Aproxime as mãos à frente do peito com cotovelos levemente flexionados.','Retorne devagar sem perder o controle.'], hasImages:false },
  { id:'One-Arm_Dumbbell_Row', name:'Remada unilateral com halter', focus:'back', equipment:'Halter e banco', primary:'Região média das costas', secondary:'Dorsais, bíceps e ombros', instructions:['Apoie uma mão e um joelho no banco e mantenha as costas alinhadas.','Puxe o halter em direção à lateral do tronco, sem girar o corpo.','Estenda o braço devagar e repita; depois troque o lado.'] },
  { id:'Wide-Grip_Lat_Pulldown', name:'Puxada frontal', focus:'back', equipment:'Polia alta', primary:'Dorsais', secondary:'Bíceps, região média das costas e ombros', instructions:['Sente e ajuste o apoio das coxas. Segure a barra com pegada aberta.','Puxe a barra à frente até a parte superior do peito, sem balançar o tronco.','Retorne de forma controlada, estendendo os braços.'] },
  { id:'Side_Lateral_Raise', name:'Elevação lateral', focus:'shoulders', equipment:'Halteres', primary:'Ombros', secondary:'Nenhum destacado no catálogo', instructions:['Fique em pé com os halteres ao lado do corpo e cotovelos levemente flexionados.','Eleve os braços para os lados até aproximadamente a altura dos ombros.','Desça devagar, sem usar impulso do tronco.'] },
  { id:'Dumbbell_Shoulder_Press', name:'Desenvolvimento com halteres', focus:'shoulders', equipment:'Halteres e banco', primary:'Ombros', secondary:'Tríceps', instructions:['Sente no banco com apoio para as costas e halteres na altura dos ombros.','Empurre os halteres para cima, sem arquear a lombar.','Desça de forma controlada até a altura dos ombros.'] },
  { id:'Dumbbell_Bicep_Curl', name:'Rosca com halteres', focus:'arms', equipment:'Halteres', primary:'Bíceps', secondary:'Antebraços', instructions:['Fique em pé com os halteres ao lado do corpo e palmas para a frente.','Flexione os cotovelos sem deslocá-los para a frente ou balançar o tronco.','Desça os halteres devagar até a posição inicial.'] },
  { id:'Triceps_Pushdown', name:'Tríceps na polia', focus:'arms', equipment:'Polia alta', primary:'Tríceps', secondary:'Nenhum destacado no catálogo', instructions:['Segure a barra da polia alta e mantenha os cotovelos junto ao tronco.','Estenda os cotovelos, levando a barra para baixo.','Retorne devagar sem afastar os braços do corpo.'] },
  { id:'Barbell_Squat', name:'Agachamento com barra', focus:'legs', equipment:'Barra e suporte', primary:'Quadríceps', secondary:'Glúteos, posteriores da coxa, panturrilhas e lombar', instructions:['Posicione a barra sobre a parte superior das costas e firme os pés no chão.','Flexione quadris e joelhos, mantendo o tronco estável e os joelhos alinhados aos pés.','Retorne empurrando o chão, sem perder o alinhamento.'] },
  { id:'Leg_Press', name:'Leg press', aliases:['Legpress','Leg press 45','Leg press 45°','Leg press 45º','Leg press horizontal','Leg press inclinado'], focus:'legs', equipment:'Máquina de leg press', primary:'Quadríceps', secondary:'Glúteos, posteriores da coxa e panturrilhas', instructions:['Ajuste o banco e apoie os pés na plataforma, mantendo costas e quadril apoiados.','Flexione os joelhos até onde conseguir manter o quadril estável.','Empurre a plataforma sem travar os joelhos.'] },
  { id:'Lying_Leg_Curls', name:'Mesa flexora', focus:'legs', equipment:'Mesa flexora', primary:'Posteriores da coxa', secondary:'Nenhum destacado no catálogo', instructions:['Deite de barriga para baixo e ajuste o rolo acima dos calcanhares.','Flexione os joelhos, aproximando os calcanhares dos glúteos sem levantar o quadril.','Estenda as pernas devagar, mantendo o controle.'] },
  { id:'Butt_Lift_Bridge', name:'Ponte de glúteos', focus:'glutes', equipment:'Peso corporal', primary:'Glúteos', secondary:'Posteriores da coxa', instructions:['Deite de costas com joelhos flexionados e pés apoiados no chão.','Eleve o quadril contraindo os glúteos, sem exagerar na curvatura lombar.','Desça o quadril devagar até a posição inicial.'] },
  { id:'Plank', name:'Prancha', focus:'core', equipment:'Peso corporal', primary:'Abdômen', secondary:'Nenhum destacado no catálogo', instructions:['Apoie os antebraços e as pontas dos pés no chão, com cotovelos abaixo dos ombros.','Mantenha cabeça, tronco e quadril alinhados e o abdômen firme.','Sustente a posição respirando normalmente; encerre quando perder o alinhamento.'] },
];

export let exerciseLibrary:LibraryExercise[]=[...curatedExercises];
let catalogPromise:Promise<LibraryExercise[]>|undefined;
export async function loadExerciseLibrary(){
  catalogPromise ||= Promise.all([
    import('./catalog/exercise-catalog-core.json',{with:{type:'json'}}),
    import('./catalog/exercise-catalog-legs.json',{with:{type:'json'}}),
    import('./catalog/exercise-catalog-arms.json',{with:{type:'json'}}),
    import('./catalog/exercise-catalog-shoulders.json',{with:{type:'json'}}),
    import('./catalog/exercise-catalog-chest.json',{with:{type:'json'}}),
    import('./catalog/exercise-catalog-back.json',{with:{type:'json'}}),
    import('./catalog/exercise-catalog-glutes.json',{with:{type:'json'}}),
    import('./wger-exercise-catalog.json',{with:{type:'json'}}),
  ]).then(([core,legs,arms,shoulders,chest,back,glutes,wgerCatalog])=>{
    const catalog=[core,legs,arms,shoulders,chest,back,glutes].flatMap(chunk=>chunk.default as LibraryExercise[]);
    exerciseLibrary=[...curatedExercises,...catalog.filter(item=>!curatedExercises.some(curated=>curated.id===item.id)),...(wgerCatalog.default as LibraryExercise[])];
    return exerciseLibrary;
  });
  await catalogPromise;
  return {exerciseLibrary,filterExercises,findSimilarExercises,exerciseEquipmentGroup,isStrengthExercise,customExercisesAsLibrary,findLibraryExercise,secondaryExerciseRegions,createCustomExerciseCopy};
}

const strengthCategories=new Set(['strength','olympic weightlifting','plyometrics','powerlifting','strongman']);
export function isStrengthExercise(exercise:LibraryExercise){
  // Curated exercises predate the imported catalog and intentionally have no category.
  return !exercise.category||strengthCategories.has(exercise.category);
}

const planImageAliases:Record<string,string>={
    'supino reto na maquina chest press':'Machine_Bench_Press',
    'desenvolvimento para ombros na maquina shoulder press':'Leverage_Shoulder_Press',
    'elevacao lateral na maquina sentada':'Seated_Side_Lateral_Raise',
    'triceps pulley com barra reta na polia':'Triceps_Pushdown',
    'triceps acima da cabeca na polia':'Cable_Rope_Overhead_Triceps_Extension',
    'agachamento no hack machine':'Hack_Squat',
    'cadeira flexora sentado':'Seated_Leg_Curl',
    'levantamento terra romeno com halteres':'Stiff-Legged_Dumbbell_Deadlift',
    'panturrilhas em pe na maquina donkey smith':'Smith_Machine_Calf_Raise',
    'puxada frontal aberta na polia alta':'Wide-Grip_Lat_Pulldown',
    'remada baixa articulada na maquina':'Leverage_Iso_Row',
    'remada neutra na maquina convergente':'Leverage_Iso_Row',
    'crucifixo inverso na maquina peck deck invertido':'Reverse_Machine_Flyes',
    'rosca direta com barra w':'EZ-Bar_Curl',
    'elevacao lateral na polia':'Standing_Low-Pulley_Deltoid_Raise',
    'supino reto articulado convergente':'Leverage_Chest_Press',
    'triceps na polia com corda':'Triceps_Pushdown_-_Rope_Attachment',
    'leg press horizontal pes altos e abertos':'Leg_Press',
    'elevacao pelvica na maquina':'Smith_Machine_Hip_Raise',
    'panturrilhas sentado na maquina soleo':'Seated_Calf_Raise',
    'prancha horizontal':'Plank',
};

export function findLibraryExercise(name: string) {
  const term=compactExerciseText(name);
  const plannedId=planImageAliases[normalizeExerciseText(name)];
  if(plannedId){const planned=exerciseLibrary.find(exercise=>exercise.id===plannedId);if(planned)return planned;}
  return exerciseLibrary.find(exercise => compactExerciseText(exercise.name)===term || exercise.aliases?.some(alias=>compactExerciseText(alias)===term));
}

export function secondaryExerciseRegions(name:string):WorkoutFocus[]{
  const id=findLibraryExercise(name)?.id;
  const regions:Record<string,WorkoutFocus[]>={Dumbbell_Bench_Press:['shoulders','arms'],Pushups:['shoulders','arms'],'One-Arm_Dumbbell_Row':['arms','shoulders'],'Wide-Grip_Lat_Pulldown':['arms','shoulders'],Dumbbell_Shoulder_Press:['arms'],Barbell_Squat:['glutes','core'],Leg_Press:['glutes'],Butt_Lift_Bridge:['legs']};
  return id?regions[id]||findLibraryExercise(name)?.secondaryRegions||[]:[];
}

export function filterExercises(query: string, focus: string, catalog:LibraryExercise[]=exerciseLibrary) {
  const terms = normalizeExerciseText(query).split(' ').filter(Boolean);
  if(!terms.length)return catalog.filter(exercise=>!focus||exercise.focus===focus);
  return catalog.filter(exercise=>{
    if(focus&&exercise.focus!==focus)return false;
    const text=normalizeExerciseText(`${exercise.name} ${exercise.aliases?.join(' ')||''} ${exercise.primary} ${exercise.secondary} ${exercise.equipment}`);
    const compact=compactExerciseText(text);
    return terms.every(term=>text.includes(term)||compact.includes(term.replace(/\s/g,'')));
  });
}

function compactExerciseText(value:string){return normalizeExerciseText(value).replace(/\s/g,'');}

export function exerciseEquipmentGroup(value:string){
  const normalized=value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(normalized.includes('barra'))return 'Barra';
  if(normalized.includes('halter'))return 'Halteres';
  if(normalized.includes('polia')||normalized.includes('cabo'))return 'Polia';
  if(normalized.includes('maquina'))return 'Máquina';
  if(normalized.includes('peso corporal'))return 'Peso corporal';
  if(normalized.includes('smith'))return 'Smith';
  return value;
}

export function findSimilarExercises(exercise:LibraryExercise,catalog:LibraryExercise[]=exerciseLibrary){
  const candidates=catalog.filter(item=>item.id!==exercise.id&&isStrengthExercise(item)&&item.focus===exercise.focus);
  const targetPrimary=normalizeExerciseText(exercise.primary);
  const samePrimary=candidates.filter(item=>normalizeExerciseText(item.primary)===targetPrimary);
  // Keep alternatives on the exact same primary muscle whenever the catalog
  // has enough choices; use the broader body region only as a fallback.
  const pool=samePrimary.length>=3?samePrimary:candidates;
  return pool.sort((a,b)=>Number(normalizeExerciseText(b.primary)===targetPrimary)-Number(normalizeExerciseText(a.primary)===targetPrimary)||Number(exerciseEquipmentGroup(b.equipment)===exerciseEquipmentGroup(exercise.equipment))-Number(exerciseEquipmentGroup(a.equipment)===exerciseEquipmentGroup(exercise.equipment))||a.name.localeCompare(b.name,'pt-BR'));
}

export function customExercisesAsLibrary(exercises:CustomExercise[]=[]):LibraryExercise[]{return exercises.map(exercise=>({...exercise,aliases:[],secondaryRegions:[]}));}

export function createCustomExerciseCopy(exercise:LibraryExercise,id=`custom-${crypto.randomUUID()}`):CustomExercise{return {id,name:exercise.name,focus:exercise.focus,equipment:exercise.equipment,primary:exercise.primary,secondary:exercise.secondary,instructions:[...exercise.instructions],source:'user',category:'strength',level:'intermediate',hasImages:false};}

function normalizeExerciseText(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');}

export function findPlannedExercise(name: string, customExerciseId?: string, customExercises: CustomExercise[] = []): LibraryExercise | undefined {
  return customExercises.find(item => item.id === customExerciseId)
    ?? customExercises.find(item => normalizeExerciseText(item.name) === normalizeExerciseText(name))
    ?? findLibraryExercise(name);
}

export function exerciseThumbnail(exercise: LibraryExercise | undefined): string | undefined {
  return exercise?.imageDataUrl || (exercise && exercise.hasImages !== false ? `/exercises/${exercise.id}/0.jpg` : undefined);
}
