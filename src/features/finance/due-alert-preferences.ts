export type DueAlertPreferences = {
  daysAhead: 3 | 7 | 14 | 30;
  excludedAccountIds: string[];
  excludedCardIds: string[];
};

export const defaultDueAlertPreferences: DueAlertPreferences = {
  daysAhead: 14,
  excludedAccountIds: [],
  excludedCardIds: [],
};

function keyFor(userId?: string) {
  return `tuudo.due-alert-preferences.v1:${userId || 'guest'}`;
}

export function readDueAlertPreferences(userId?: string): DueAlertPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) || 'null');
    if (!value || typeof value !== 'object') return defaultDueAlertPreferences;
    const saved = value as Partial<DueAlertPreferences>;
    const daysAhead = [3, 7, 14, 30].includes(Number(saved.daysAhead)) ? Number(saved.daysAhead) as DueAlertPreferences['daysAhead'] : 14;
    return {
      daysAhead,
      excludedAccountIds: Array.isArray(saved.excludedAccountIds) ? saved.excludedAccountIds.filter((id): id is string => typeof id === 'string') : [],
      excludedCardIds: Array.isArray(saved.excludedCardIds) ? saved.excludedCardIds.filter((id): id is string => typeof id === 'string') : [],
    };
  } catch { return defaultDueAlertPreferences; }
}

export function saveDueAlertPreferences(userId: string | undefined, preferences: DueAlertPreferences) {
  try { localStorage.setItem(keyFor(userId), JSON.stringify(preferences)); } catch { /* current session still works */ }
}
