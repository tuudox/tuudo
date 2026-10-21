import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const api = 'https://wger.de/api/v2';
const readPages = async (path) => {
  const rows = [];
  let next = `${api}/${path}`;
  while (next) {
    const response = await fetch(next);
    if (!response.ok) throw new Error(`wger returned ${response.status} for ${next}`);
    const page = await response.json();
    rows.push(...page.results);
    next = page.next;
  }
  return rows;
};

const [languages, licenses, sourceExercises, currentCatalog] = await Promise.all([
  readPages('language/?limit=100'),
  readPages('license/?limit=100'),
  readPages('exerciseinfo/?limit=100'),
  Promise.resolve(JSON.parse(readFileSync('src/features/workouts/exercise-catalog.json', 'utf8'))),
]);

const portuguese = languages.find(language => language.short_name === 'pt');
if (!portuguese) throw new Error('wger Portuguese translations were not found');
const licenseById = new Map(licenses.map(license => [license.id, license]));
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const existingNames = new Set(currentCatalog.flatMap(item => [item.name, ...(item.aliases || [])]).map(normalize));
const focusByCategory = { Chest: 'chest', Back: 'back', Shoulders: 'shoulders', Arms: 'arms', Legs: 'legs', Abs: 'core', Calves: 'legs', Cardio: 'cardio' };
const muscleNames = {
  'pectoralis major': 'Peitoral', 'pectoralis minor': 'Peitoral', 'triceps brachii': 'Tríceps',
  'biceps brachii': 'Bíceps', 'brachialis': 'Braquial', 'brachioradialis': 'Antebraços',
  'latissimus dorsi': 'Dorsais', 'trapezius': 'Trapézio', 'deltoid': 'Ombros',
  'deltoid anterior': 'Ombros', 'deltoid lateral': 'Ombros', 'deltoid posterior': 'Ombros',
  'rectus abdominis': 'Abdômen', 'obliquus externus abdominis': 'Oblíquos',
  'quadriceps femoris': 'Quadríceps', 'hamstrings': 'Posteriores da coxa',
  'gluteus maximus': 'Glúteos', 'gluteus medius': 'Glúteos', 'gastrocnemius': 'Panturrilhas',
  'soleus': 'Panturrilhas', 'erector spinae': 'Lombar', 'rhomboid': 'Região média das costas',
  'forearms': 'Antebraços', 'forearm': 'Antebraços',
  'hamstring': 'Posteriores da coxa', 'hamstrings': 'Posteriores da coxa', 'chest': 'Peitoral',
  'arms': 'Braços', 'back': 'Costas', 'shoulders': 'Ombros', 'legs': 'Pernas',
  'abs': 'Abdômen', 'cardio': 'Cardio',
};
const equipmentNames = {
  'none': 'Peso corporal', 'none bodyweight exercise': 'Peso corporal', 'bodyweight': 'Peso corporal', 'barbell': 'Barra',
  'dumbbell': 'Halteres', 'ez bar': 'Barra EZ', 'sz bar': 'Barra EZ', 'cable': 'Polia', 'cable machine': 'Polia',
  'machine': 'Máquina', 'bench': 'Banco', 'gym mat': 'Colchonete', 'kettlebell': 'Kettlebell', 'pull up bar': 'Barra fixa',
  'medicine ball': 'Bola medicinal', 'exercise ball': 'Bola de exercícios', 'resistance band': 'Elástico',
  'rings': 'Argolas', 'foam roller': 'Rolo de liberação',
};
const correctedNames = {
    'wger-475': 'Barra fixa', 'wger-477': 'Barra fixa assistida na máquina', 'wger-981': 'Subida no banco',
    'wger-194': 'Mergulho em barras paralelas', 'wger-454': 'Flexão pike', 'wger-615': 'Agachamento com barra',
    'wger-616': 'Agachamento com salto', 'wger-632': 'Agachamento sumô', 'wger-570': 'Encolhimento de ombros',
    'wger-984': 'Afundo', 'wger-999': 'Afundo reverso', 'wger-991': 'Afundo estático sem peso',
    'wger-992': 'Afundo estático sem peso', 'wger-990': 'Coice de glúteo no solo', 'wger-718': 'Agachamento isométrico na parede',
  'wger-272': 'Rosca martelo', 'wger-1654': 'Elevação lateral na máquina', 'wger-983': 'Corrida com joelhos altos',
  'wger-993': 'Pular corda', 'wger-986': 'Agachamento lateral', 'wger-987': 'Agachamento lateral',
  'wger-988': 'Agachamento búlgaro sem peso', 'wger-989': 'Agachamento búlgaro sem peso',
  'wger-991': 'Agachamento dividido sem peso', 'wger-992': 'Agachamento dividido sem peso',
  'wger-456': 'Agachamento pistol', 'wger-1020': 'Agachamento pistol',
  'wger-702': 'Elevação unilateral de panturrilha', 'wger-1021': 'Elevação unilateral de panturrilha',
  'wger-580': 'Prancha lateral', 'wger-1019': 'Prancha lateral', 'wger-627': 'Stiff com barra',
  'wger-1280': 'Puxada fechada para bíceps', 'wger-1654': 'Elevação lateral na máquina',
  'wger-994': 'Círculos de braço para frente', 'wger-995': 'Círculos de braço para trás',
  'wger-1002': 'Postura da criança', 'wger-1004': 'Rotação de ombro para frente',
  'wger-1005': 'Rotação de ombro para trás', 'wger-1006': 'Recolhimento do queixo',
  'wger-1007': 'Rotação do pescoço', 'wger-1670': 'Balanço de perna para frente e para trás',
};
const correctedEquipment = { 'wger-661': 'Máquina', 'wger-1654': 'Máquina', 'wger-477': 'Máquina' };
const correctedPrimary = { 'wger-51': 'Antebraços' };
const correctedFocus = {
  'wger-51': 'arms', 'wger-376': 'core', 'wger-454': 'shoulders', 'wger-456': 'legs',
  'wger-616': 'legs', 'wger-627': 'legs', 'wger-632': 'legs', 'wger-702': 'legs',
  'wger-718': 'legs', 'wger-981': 'legs', 'wger-984': 'legs', 'wger-986': 'legs',
  'wger-988': 'legs', 'wger-990': 'glutes', 'wger-991': 'legs', 'wger-996': 'core',
  'wger-999': 'legs', 'wger-1003': 'legs', 'wger-1004': 'shoulders', 'wger-1005': 'shoulders',
  'wger-1006': 'shoulders', 'wger-1007': 'shoulders', 'wger-1008': 'shoulders',
  'wger-1009': 'shoulders', 'wger-1010': 'shoulders', 'wger-1011': 'shoulders',
  'wger-1280': 'arms', 'wger-1654': 'shoulders', 'wger-1670': 'legs',
};
const correctedCategory = {
    'wger-320': 'cardio', 'wger-983': 'cardio', 'wger-993': 'cardio',
  'wger-994': 'stretching', 'wger-995': 'stretching', 'wger-1004': 'stretching', 'wger-1005': 'stretching',
  'wger-1006': 'stretching', 'wger-1007': 'stretching', 'wger-1008': 'stretching', 'wger-1009': 'stretching',
  'wger-1010': 'stretching', 'wger-1011': 'stretching', 'wger-1670': 'stretching',
};
const correctedAliases = {
  'wger-477': ['Graviton', 'Máquina de barra fixa assistida', 'Pull-up assistido na máquina'],
  'wger-981': ['Step-up', 'Step-ups', 'Subida no banco sem peso'],
  'wger-272': ['Rosca martelo com halteres'],
  'wger-1654': ['Elevação lateral máquina', 'Elevação lateral com máquina'],
  'wger-627': ['Stiff', 'Levantamento terra romeno'],
  'wger-1280': ['Puxada para bíceps', 'Pulley fechado para bíceps'],
  'wger-993': ['Corda de pular', 'Cordas de pular'],
};

function toPlainText(html) {
  return String(html || '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|li|h[1-6]|div|ol|ul)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function muscleLabel(muscle) {
  const key = normalize(muscle.name);
  return muscleNames[key] || muscleNames[normalize(muscle.name_en)] || muscle.name_en || muscle.name;
}

function equipmentLabel(item) {
  const key = normalize(item.name);
  return equipmentNames[key] || item.name;
}

function exerciseCategory(item, name) {
  if (item.category?.name === 'Cardio') return 'cardio';
  if (correctedCategory[`wger-${item.id}`]) return correctedCategory[`wger-${item.id}`];
  if (/alongamento|stretch|postura da crianca|circulos de|rotacao (?:do|de) ombro|rotacao do pescoco|recolhimento do queixo|balanco de perna|virar a cabeca/i.test(normalize(name))) return 'stretching';
  if (/burpee|polichinelos|joelhos altos|pular corda|montanhistas/i.test(normalize(name))) return 'plyometrics';
  return 'strength';
}

function exerciseFocus(item, primary, name) {
  if (item.category?.name === 'Cardio') return 'cardio';
  const label = normalize(muscleLabel(item.muscles[0] || { name: primary }));
  if (/abdomen|obliqu|core/.test(label)) return 'core';
  if (/peitoral|chest/.test(label)) return 'chest';
  if (/triceps|biceps|bracos|antebracos|braquial/.test(label)) return 'arms';
  if (/ombros|delto|trapezio/.test(label)) return 'shoulders';
  if (/dorsais|costas|lombar|back/.test(label)) return 'back';
  if (/glute/.test(label)) return 'glutes';
  if (/quadriceps|posteriores|panturrilhas|pernas|hamstring|calf/.test(label)) return 'legs';
  return focusByCategory[item.category?.name] || focusByCategory.Chest;
}

const seenNames = new Set(existingNames);
const imported = [];
const skipped = { missingPortuguese: 0, noInstructions: 0, duplicate: 0, missingFocus: 0 };
for (const item of sourceExercises) {
  const translation = item.translations.find(candidate => candidate.language === portuguese.id);
  if (!translation) { skipped.missingPortuguese++; continue; }
  const name = correctedNames[`wger-${item.id}`] || translation.name?.trim();
  const instructions = toPlainText(translation.description);
  const primary = correctedPrimary[`wger-${item.id}`] || item.muscles.map(muscleLabel).filter(Boolean).join(', ') || muscleNames[normalize(item.category?.name)] || item.category?.name || 'Não especificado';
  const focus = correctedFocus[`wger-${item.id}`] || exerciseFocus(item, primary, name);
  if (!instructions.length) { skipped.noInstructions++; continue; }
  if (!focus) { skipped.missingFocus++; continue; }
  if (!name || seenNames.has(normalize(name))) { skipped.duplicate++; continue; }
  seenNames.add(normalize(name));
  const exerciseLicense = licenseById.get(translation.license) || item.license;
  const muscles = item.muscles.map(muscleLabel).filter(Boolean);
  const secondary = item.muscles_secondary.map(muscleLabel).filter(Boolean);
  imported.push({
    id: `wger-${item.id}`,
    name,
    focus,
    category: correctedCategory[`wger-${item.id}`] || exerciseCategory(item, name),
    level: 'intermediate',
    equipment: correctedEquipment[`wger-${item.id}`] || item.equipment.map(equipmentLabel).join(', ') || 'Não especificado',
    primary: muscles.join(', ') || muscleNames[normalize(item.category?.name)] || item.category.name,
    secondary: secondary.join(', ') || 'Nenhum destacado no catálogo',
    secondaryRegions: [],
    instructions,
    hasImages: false,
    sourceImagePaths: [],
    aliases: [...[item.translations.find(candidate => candidate.language === 2)?.name].filter(Boolean), ...(correctedAliases[`wger-${item.id}`] || [])],
    source: 'wger',
    sourceUrl: `https://wger.de/api/v2/exerciseinfo/${item.id}/`,
    sourceAuthor: translation.license_author || item.license_author || 'Autor indicado no wger',
    license: exerciseLicense?.short_name || 'CC BY-SA',
    licenseUrl: exerciseLicense?.url || 'https://creativecommons.org/licenses/by-sa/4.0/',
  });
}

writeFileSync('src/features/workouts/wger-exercise-catalog.json', JSON.stringify(imported));
mkdirSync('public/exercises', { recursive: true });
copyFileSync('src/features/workouts/wger-exercise-catalog.json', 'public/exercises/wger-exercise-catalog.json');
writeFileSync('public/exercises/wger-attribution.md', `# Exercícios adicionais do wger\n\nEste catálogo em português contém ${imported.length} registros adicionais provenientes do [wger](https://wger.de/). Os textos foram adaptados da marcação HTML para texto simples; os nomes e instruções mantêm a licença e autoria indicadas individualmente em cada registro do catálogo.\n\nA maioria dos textos está sob Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0); alguns registros usam CC BY-SA 3.0 ou CC0. Consulte os campos sourceAuthor, license e licenseUrl em cada registro.\n\nA integração não copia imagens do wger, pois imagens podem ter licenças e autores distintos do texto.\n`);
console.log(JSON.stringify({ imported: imported.length, skipped, licenses: imported.reduce((totals, item) => (totals[item.license] = (totals[item.license] || 0) + 1, totals), {}) }));
