export type DemoWaterPreferences = { enabled: boolean; target_ml: number; interval_minutes: number; start_time: string; end_time: string };
export type DemoWaterIntake = { id: string; amount_ml: number; consumed_at: string };
export type DemoWaterState = { preferences: DemoWaterPreferences; intakes: DemoWaterIntake[] };

export const demoWaterStorageKey = 'tuudo.water.demo.v1';
export const defaultDemoWater: DemoWaterState = {
  preferences: { enabled: false, target_ml: 2000, interval_minutes: 60, start_time: '08:00', end_time: '21:00' },
  intakes: [],
};

export function readDemoWater(): DemoWaterState {
  try {
    const value = JSON.parse(localStorage.getItem(demoWaterStorageKey) || '{}') as Partial<DemoWaterState>;
    const preferences = value.preferences && typeof value.preferences === 'object' ? value.preferences : {};
    const intakes = Array.isArray(value.intakes) ? value.intakes.filter((item): item is DemoWaterIntake => Boolean(item) && typeof item.id === 'string' && Number.isFinite(item.amount_ml) && typeof item.consumed_at === 'string') : [];
    return { preferences: { ...defaultDemoWater.preferences, ...preferences }, intakes };
  } catch { return defaultDemoWater; }
}

export function writeDemoWater(state: DemoWaterState): boolean {
  try { localStorage.setItem(demoWaterStorageKey, JSON.stringify(state)); return true; }
  catch { return false; }
}

export function todayDemoWaterTotal(intakes: DemoWaterIntake[]): number {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return intakes.filter(item => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(item.consumed_at)) === today).reduce((sum, item) => sum + item.amount_ml, 0);
}
