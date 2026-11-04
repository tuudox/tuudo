import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const original=JSON.parse(readFileSync('public/exercises/source.json','utf8'));
const translations=JSON.parse(readFileSync('public/exercises/translations-ptbr.json','utf8'));
const translated=new Map(translations.map(item=>[item.id,item]));
for(const item of [
  {id:'Kettlebell_Halo',name:'Halo com kettlebell',instructions:['Fique em pé com os pés na largura do quadril. Segure o kettlebell invertido pelas laterais da alça, próximo ao peito, mantendo abdômen e glúteos firmes.','Com os cotovelos perto da cabeça, leve o kettlebell por uma orelha, passe por trás da cabeça e retorne pelo outro lado ao peito.','Complete os círculos em uma direção e repita na outra, devagar, sem mover cabeça, quadril ou lombar. Use menos carga se precisar arquear as costas.']},
  {id:'Kettlebell_Halo_With_Overhead_Extension',name:'Halo com extensão acima da cabeça',instructions:['Em pé, segure o kettlebell invertido pelas laterais da alça junto ao peito. Mantenha abdômen e glúteos firmes.','Circule por uma orelha até atrás da cabeça e pause. Estenda os cotovelos, elevando o kettlebell acima da cabeça com os braços junto às orelhas.','Flexione os cotovelos devagar para retornar à posição atrás da cabeça. Complete o círculo pelo outro lado até o peito.','Alterne o sentido a cada repetição, sem mover o tronco. Reduza a carga ou faça os dois movimentos separados se precisar inclinar as costas.']},
  {id:'Kettlebell_Overhead_Triceps_Extension',name:'Extensão de tríceps acima da cabeça com kettlebell',instructions:['Em pé, segure o kettlebell pelas laterais da alça com ambas as mãos e estenda os braços acima da cabeça.','Firme o abdômen e mantenha os braços verticais e próximos da cabeça. Flexione os cotovelos para baixar a carga atrás da cabeça, respeitando sua mobilidade.','Estenda os cotovelos para retornar sem mover os braços ou arquear a lombar.']},
])translated.set(item.id,item);
const muscles={abdominals:'Abdômen',abductors:'Abdutores',adductors:'Adutores',biceps:'Bíceps',calves:'Panturrilhas',chest:'Peitoral',forearms:'Antebraços',glutes:'Glúteos',hamstrings:'Posteriores da coxa',lats:'Dorsais','lower back':'Lombar','middle back':'Região média das costas',neck:'Pescoço',quadriceps:'Quadríceps',shoulders:'Ombros',traps:'Trapézio',triceps:'Tríceps'};
const regions={abdominals:'core',abductors:'legs',adductors:'legs',biceps:'arms',calves:'legs',chest:'chest',forearms:'arms',glutes:'glutes',hamstrings:'legs',lats:'back','lower back':'core','middle back':'back',neck:'shoulders',quadriceps:'legs',shoulders:'shoulders',traps:'back',triceps:'arms'};
const equipment={bands:'Elásticos',barbell:'Barra','body only':'Peso corporal',cable:'Polia',dumbbell:'Halteres','e-z curl bar':'Barra EZ','exercise ball':'Bola de exercícios','foam roll':'Rolo de liberação',kettlebells:'Kettlebell',machine:'Máquina','medicine ball':'Bola medicinal',other:'Outro'};
const catalog=[];const missing=[];
const correctedNames={Bench_Press_with_Chains:'Supino com barra e correntes',Chain_Press:'Supino com correntes nas mãos',Air_Bike:'Abdominal bicicleta',Jogging_Treadmill:'Trote na esteira',Running_Treadmill:'Corrida na esteira',Power_Clean_from_Blocks:'Power clean a partir de blocos',Split_Squat_with_Dumbbells:'Agachamento búlgaro com halteres',Thigh_Abductor:'Cadeira abdutora',Thigh_Adductor:'Cadeira adutora',Leg_Extensions:'Cadeira extensora',Arnold_Dumbbell_Press:'Desenvolvimento Arnold com halteres',Kettlebell_Arnold_Press:'Desenvolvimento Arnold com kettlebell',Atlas_Stone_Trainer:'Treino de levantamento de pedras Atlas',Atlas_Stones:'Levantamento de pedras Atlas',Barbell_Step_Ups:'Subida no banco com barra',Dumbbell_Step_Ups:'Subida no banco com halteres',Cuban_Press:'Desenvolvimento cubano',Clean:'Clean olímpico (1º tempo)',Clean_and_Jerk:'Clean and jerk (1º tempo e arremesso)',Snatch:'Arranco (snatch)',Snatch_Balance:'Arranco com equilíbrio (snatch balance)',Hang_Clean:'Clean suspenso',Hang_Snatch:'Arranco suspenso (hang snatch)',JM_Press:'JM press para tríceps',Svend_Press:'Aperto de anilhas (Svend press)',Tate_Press:'Tate press para tríceps',Butterfly:'Voador na máquina',Cable_Chest_Press:'Supino no cabo',Incline_Cable_Chest_Press:'Supino inclinado no cabo',Incline_Cable_Flye:'Crucifixo inclinado no cabo',Cable_Crunch:'Abdominal na polia','Close-Grip_Front_Lat_Pulldown':'Puxada frontal com pegada fechada','Full_Range-Of-Motion_Lat_Pulldown':'Puxada frontal com amplitude completa','Wide-Grip_Lat_Pulldown':'Puxada frontal com pegada aberta',One_Arm_Lat_Pulldown:'Puxada unilateral na polia',Pallof_Press:'Pallof press',Pallof_Press_With_Rotation:'Pallof press com rotação'};
const gymAliases={
  Thigh_Abductor:['Abdutor de coxas','Abdutora','Máquina abdutora','Abdução de quadril na máquina'],
  Thigh_Adductor:['Adutor de coxas','Adutora','Máquina adutora','Adução de quadril na máquina'],
  Leg_Extensions:['Extensão de pernas','Extensora','Extensora de quadríceps','Leg extension'],
  Lying_Leg_Curls:['Mesa flexora','Flexora deitada','Flexão de pernas deitado'],
  Seated_Leg_Curl:['Flexora sentada','Mesa flexora sentada'],
  Standing_Leg_Curl:['Flexora em pé','Flexão de pernas em pé'],
  Butterfly:['Peck deck','Voador','Crucifixo na máquina'],
  Cable_Chest_Press:['Supino no cabo','Supino na polia','Press de peito na polia'],
  Cable_Crunch:['Abdominal na polia','Crunch no pulley'],
  Cable_Seated_Crunch:['Abdominal sentado na polia','Crunch sentado no pulley'],
  Cable_Reverse_Crunch:['Abdominal infra na polia','Elevação de quadril no pulley'],
  'Close-Grip_Front_Lat_Pulldown':['Puxada frontal fechada','Pulley frente fechado'],
  One_Arm_Lat_Pulldown:['Puxada unilateral','Pulley unilateral'],
  Seated_Cable_Rows:['Remada baixa','Remada sentada no pulley'],
  'Seated_One-arm_Cable_Pulley_Rows':['Remada baixa unilateral','Remada unilateral no pulley'],
  'V-Bar_Pulldown':['Puxada com barra V','Pulley frente com barra V'],
  'Rope_Straight-Arm_Pulldown':['Pulley braço reto','Puxada com braços estendidos'],
  'Straight-Arm_Pulldown':['Pulley braço reto','Puxada com braços estendidos'],
  Leverage_Decline_Chest_Press:['Supino declinado máquina'],
  Machine_Bicep_Curl:['Rosca bíceps máquina','Rosca na máquina'],
  Machine_Shoulder_Military_Press:['Desenvolvimento máquina','Desenvolvimento de ombros máquina'],
  Reverse_Machine_Flyes:['Crucifixo inverso máquina','Voador inverso','Peck deck inverso'],
  Smith_Machine_Bench_Press:['Supino no Smith'],
  Smith_Machine_Incline_Bench_Press:['Supino inclinado no Smith'],
  'Smith_Machine_Close-Grip_Bench_Press':['Supino fechado no Smith'],
  Smith_Machine_Decline_Press:['Supino declinado no Smith'],
  Smith_Machine_Squat:['Agachamento no Smith'],
  Smith_Machine_Leg_Press:['Leg press no Smith'],
  Narrow_Stance_Leg_Press:['Leg press fechado','Leg press com pés juntos'],
  Narrow_Stance_Hack_Squats:['Agachamento hack fechado'],
  Cable_Hip_Adduction:['Adução de quadril na polia','Adução na polia'],
  Cable_Hip_Abduction:['Abdução de quadril na polia','Abdução na polia'],
  Leg_Press:['Leg press','Legpress','Leg press 45','Leg press 45°','Leg press 45º','Leg press horizontal','Leg press inclinado'],
  Hack_Squat:['Hack Machine','Máquina hack','Hack squat'],
  Barbell_Hip_Thrust:['Hip thrust','Elevação pélvica','Elevação de quadril com barra'],
  Smith_Machine_Hip_Raise:['Elevação de quadril no Smith','Hip raise no Smith'],
  Standing_Calf_Raises:['Panturrilha em pé','Panturrilha em pé na máquina','Standing calf raise'],
  Seated_Calf_Raise:['Panturrilha sentada','Gêmeos sentado na máquina','Seated calf raise'],
  Calf_Press_On_The_Leg_Press_Machine:['Panturrilha no leg press','Panturrilha no aparelho leg press'],
  'Wide-Grip_Lat_Pulldown':['Puxada alta','Puxada alta no pulley','Pulley alto','Pulley frente','Puxada frontal','Puxada alta aberta'],
  'Full_Range-Of-Motion_Lat_Pulldown':['Puxada alta','Pulley alto','Pulley frente','Puxada frontal'],
  Leverage_High_Row:['Remada alta na máquina','Remada articulada alta'],
  Leverage_Iso_Row:['Remada articulada na máquina','Remada articulada'],
  Machine_Bench_Press:['Supino máquina','Chest press','Máquina de supino reto','Supino reto na máquina'],
  Leverage_Chest_Press:['Supino máquina','Chest press articulado','Máquina de supino reto'],
  Leverage_Incline_Chest_Press:['Supino inclinado máquina','Chest press inclinado','Máquina de supino inclinado'],
  Cable_Crossover:['Crossover','Cross over','Crucifixo no crossover','Crossover na polia'],
  Leverage_Shoulder_Press:['Desenvolvimento de ombros na máquina','Desenvolvimento máquina'],
  Machine_Preacher_Curls:['Rosca Scott máquina','Máquina de rosca Scott','Máquina de rosca direta Scott'],
  Machine_Triceps_Extension:['Tríceps máquina','Máquina de tríceps','Extensão de tríceps na máquina','Pulley de tríceps'],
  'Band_Assisted_Pull-Up':['Barra fixa','Barra fixa assistida','Pull-up assistido com elástico'],
  Parallel_Bar_Dip:['Barras paralelas','Dips nas barras paralelas','Mergulho nas paralelas'],
  Bicycling_Stationary:['Bicicleta ergométrica','Bicicleta ergométrica vertical','Bicicleta vertical'],
  Recumbent_Bike:['Bicicleta ergométrica horizontal','Bicicleta horizontal','Bicicleta reclinada'],
  Elliptical_Trainer:['Transport','Elíptico transport','Elíptico ergométrico'],
  Stairmaster:['Simulador de escada','Stair climber','Escada ergométrica'],
  Step_Mill:['Simulador de escada','Stair climber','Step mill'],
  Rowing_Stationary:['Remo indoor','Ergômetro de remo','Remo ergométrico'],
  Running_Treadmill:['Esteira ergométrica','Esteira','Corrida na esteira'],
  Walking_Treadmill:['Esteira ergométrica','Esteira','Caminhada na esteira'],
  Jogging_Treadmill:['Esteira ergométrica','Esteira','Trote na esteira'],
  Ab_Crunch_Machine:['Cadeira abdominal','Abdominal crunch machine','Abdominal na máquina','Crunch na máquina','Máquina abdominal'],
  Hyperextensions_Back_Extensions:['Banco extensor lombar','Banco lombar 45','Extensão lombar 45º','Extensão lombar no banco'],
  Battling_Ropes:['Corda naval','Cordas navais','Battling ropes'],
  Tire_Flip:['Pneu de trator','Virada de pneu','Tire flip'],
  Rope_Jumping:['Corda de pular','Cordas de pular','Pular corda'],
  'Inverted_Row_with_Straps':['Remada no TRX','TRX row','Remada suspensa com TRX'],
  Suspended_Row:['Remada no TRX','TRX row','Remada suspensa'],
  'Split_Squat_with_Dumbbells':['Agachamento búlgaro','Búlgara','Bulgarian split squat'],
  Barbell_Full_Squat:['Agachamento livre','Agachamento com barra','Agachamento no rack'],
  Plate_Pinch:['Anilhas','Pinça com anilhas'],
};
function gymSearchAliases(item,translatedName){
  const aliases=new Set(gymAliases[item.id]||[]);
  const add=(value)=>{if(value&&value.toLowerCase()!==translatedName.toLowerCase())aliases.add(value);};
  const primary=item.primaryMuscles[0];
  if(item.id.includes('Smith'))for(const alias of ['Smith Machine','Máquina Smith','Barra guiada'])aliases.add(alias);
  if(item.equipment==='e-z curl bar')for(const alias of ['Barra W','Barra EZ','Barra Z'])aliases.add(alias);
  if(item.equipment==='foam roll')for(const alias of ['Foam roller','Foam roller','Rolo de liberação miofascial'])aliases.add(alias);
  for(const sourceName of [translatedName]){
    if(/pulldown/i.test(sourceName)){add(sourceName.replace(/pulldown/ig,'puxada'));add(sourceName.replace(/pulldown/ig,'pulley'));}
    if(/smith\s*machine/i.test(sourceName))add(sourceName.replace(/smith\s*machine/ig,'Smith'));
    if(/crunch/i.test(sourceName))add(sourceName.replace(/crunch/ig,'abdominal'));
    if(/flye?s?/i.test(sourceName)&&primary==='chest')add(sourceName.replace(/flye?s?/ig,'crucifixo'));
    if(/\bpress\b/i.test(sourceName)){
      if(primary==='chest')add(sourceName.replace(/\bpress\b/ig,'supino'));
      if(primary==='shoulders')add(sourceName.replace(/\bpress\b/ig,'desenvolvimento'));
    }
    if(/step\s*ups?/i.test(sourceName))add(sourceName.replace(/step\s*ups?/ig,'subida no banco'));
    if(/\bcurl\b/i.test(sourceName)){
      if(primary==='biceps')add(sourceName.replace(/\bcurl\b/ig,'rosca'));
      if(primary==='hamstrings')add(sourceName.replace(/\bcurl\b/ig,'flexora'));
    }
  }
  return [...aliases];
}
for(const item of original){const pt=translated.get(item.id);if(!pt||!pt.name||!Array.isArray(pt.instructions)||!pt.instructions.length){missing.push(item.id);continue;}
  const focus=regions[item.primaryMuscles[0]];if(!focus)throw new Error(`Muscle without region: ${item.id}`);
  let name=correctedNames[item.id]||pt.name;
  name=name.replace(/Smith\s*Machine/gi,'Smith').replace(/Pulldown/gi,'Puxada').replace(/Crunch/gi,'Abdominal').replace(/Step\s*Up/gi,'Subida no banco').replace(/Windmill/gi,'Moinho');
  if(item.primaryMuscles[0]==='chest')name=name.replace(/\bPress\b/gi,'Supino').replace(/\bFlye?s?\b/gi,'Crucifixo');
  if(item.primaryMuscles[0]==='shoulders')name=name.replace(/\bPress\b/gi,'Desenvolvimento');
  const sourceImagePaths=Array.isArray(item.images)?item.images:[];
  const hasImages=sourceImagePaths.length>0&&sourceImagePaths.every(path=>existsSync(`public/exercises/${path}`));
  catalog.push({id:item.id,name,focus,category:item.category,level:item.level,equipment:equipment[item.equipment]||'Não especificado',primary:item.primaryMuscles.map(muscle=>muscles[muscle]||muscle).join(', '),secondary:item.secondaryMuscles.map(muscle=>muscles[muscle]||muscle).join(', ')||'Nenhum destacado no catálogo',secondaryRegions:[...new Set(item.secondaryMuscles.map(muscle=>regions[muscle]).filter(region=>region&&region!==focus))],instructions:pt.instructions,hasImages,sourceImagePaths,aliases:[...(item.id==='Air_Bike'?[]:[item.name]),...gymSearchAliases(item,name)]});
}
writeFileSync('src/features/workouts/exercise-catalog.json',JSON.stringify(catalog));
const catalogDirectory='src/features/workouts/catalog';
mkdirSync(catalogDirectory,{recursive:true});
for(const focus of ['core','legs','arms','shoulders','chest','back','glutes']){
  writeFileSync(`${catalogDirectory}/exercise-catalog-${focus}.json`,JSON.stringify(catalog.filter(item=>item.focus===focus)));
}
const imageReferences=catalog.flatMap(item=>item.sourceImagePaths);
const presentImageReferences=imageReferences.filter(path=>existsSync(`public/exercises/${path}`));
writeFileSync('public/exercises/import-report.json',JSON.stringify({sourceCount:original.length,translatedCount:catalog.length,missingTranslation:missing,sourceImageReferenceCount:catalog.filter(item=>item.sourceImagePaths.length).length,imageReferenceCount:imageReferences.length,bundledImageCount:presentImageReferences.length,bundledImagePairs:catalog.filter(item=>item.hasImages).length,missingImageReferenceCount:imageReferences.length-presentImageReferences.length,translationSource:'https://github.com/gugeldev/exercicios-bd-ptbr',translationLicense:'CC0-1.0',imageSource:'https://github.com/yuhonas/free-exercise-db',imageRights:'The upstream maintainer has not confirmed the origin or licensing of the photos. Images were bundled at the user\'s explicit direction and risk acceptance; source attribution and risk are documented in public/exercises/README.md.'},null,2));
console.log(JSON.stringify({translated:catalog.length,missing,maxName:Math.max(...catalog.map(item=>item.name.length)),bundledImages:presentImageReferences.length,bundledPairs:catalog.filter(item=>item.hasImages).length}));
