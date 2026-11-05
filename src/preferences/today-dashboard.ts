export const todaySections = [
  { id: 'english', label: 'Incentivo de estudo de inglês' },
  { id: 'water', label: 'Consumo de água' },
  { id: 'finance', label: 'Saldo e gastos' },
  { id: 'tasks', label: 'Tarefas do dia' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'bills', label: 'Contas próximas do vencimento' },
  { id: 'review', label: 'Pendências financeiras' },
  { id: 'movement', label: 'Treino e movimento' },
  { id: 'assistant', label: 'Atalho para organizar ideias' },
] as const;

export type TodaySectionId = typeof todaySections[number]['id'];
export type TodaySections = Record<TodaySectionId, boolean>;

const key = 'tuudo.today-sections.v1';
export const defaultTodaySections: TodaySections = {
  english: true, water: true, finance: true, tasks: true, agenda: true,
  bills: true, review: true, movement: true, assistant: true,
};

export function readTodaySections(): TodaySections {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || 'null') as Partial<TodaySections> | null;
    return stored ? Object.fromEntries(todaySections.map(section => [section.id, stored[section.id] !== false])) as TodaySections : defaultTodaySections;
  } catch {
    return defaultTodaySections;
  }
}

export function saveTodaySections(next: TodaySections) {
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* keep the current choice in memory */ }
  window.dispatchEvent(new Event('tuudo:today-sections'));
}
