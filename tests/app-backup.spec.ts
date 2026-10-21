import { test, expect } from '@playwright/test';
import { parseAppBackup } from '../src/features/data/backup';
import { createTrainingPlan } from '../src/features/workouts/workout-plan';

const id = '550e8400-e29b-41d4-a716-446655440000';
const backup = {
  format: 'tuudo.app.backup', version: 1, exported_at: '2026-10-18T01:00:00.000Z',
  tables: {
    tasks: [{ id, title: 'Organizar semana', done: false, version: 1, created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    category_budgets: [{ id: '550e8400-e29b-41d4-a716-446655440001', month: '2026-10-01', category: 'Moradia', limit_cents: 120000, created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    finance_notification_preferences: { days_ahead: 7, excluded_account_ids: ['checking'], excluded_card_ids: ['card-1'], updated_at: '2026-10-18T00:00:00.000Z' },
    training_plans: [{ id: '550e8400-e29b-41d4-a716-446655440002', schema_version: 1, state: createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: ['legs'], experience: 'beginner' }, '2026-10-18T00:00:00.000Z'), created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    finance_snapshot: { schema_version: 1, updated_at: '2026-10-18T00:00:00.000Z', state: {
      accounts: [{ id: 'checking', name: 'Conta', currency: 'BRL', balance: 1000 }], movements: [], transfers: [], cards: [], charges: [], imported: false, balanceDate: null,
      cardRecurring: [], invoiceLinks: [], investments: [{ id: 'inv-1', ticker: 'TESTE' }], exchanges: [{ id: 'fx-1', rate: 1 }],
      statementImports: [{ id: 'batch-1', accountId: 'checking', sourceName: 'outubro.csv', fingerprint: 'abc123', importedAt: '2026-10-18T00:00:00.000Z', startDate: '2026-10-17', endDate: '2026-10-18', rows: [{ id: 'line-1', date: '2026-10-18', description: 'Tarifa', signedCents: -125 }] }],
    } },
  },
};

test('full app backup includes every saved data group and preserves finance content', () => {
  const parsed = parseAppBackup(JSON.stringify(backup));
  expect(parsed.tables.tasks).toHaveLength(1);
  expect(parsed.tables.category_budgets).toHaveLength(1);
  expect(parsed.tables.category_budgets[0].currency).toBe('BRL');
  expect(parsed.tables.finance_snapshot?.state.imported).toBe(false);
  expect(parsed.tables.finance_snapshot?.state.investments).toEqual([{ id: 'inv-1', ticker: 'TESTE' }]);
  expect(parsed.tables.finance_snapshot?.state.exchanges).toEqual([{ id: 'fx-1', rate: 1 }]);
  expect(parsed.tables.finance_snapshot?.state.statementImports?.[0].rows[0].description).toBe('Tarifa');
  expect(parsed.tables.finance_notification_preferences).toMatchObject({ days_ahead: 7, excluded_account_ids: ['checking'], excluded_card_ids: ['card-1'] });
  expect(parsed.tables.training_plans[0].state).toMatchObject({ split: 'Corpo inteiro · 3 dias', profile: { focus: ['legs'] }, days: [{ weekday: 1 }, { weekday: 3 }, { weekday: 5 }] });
});

test('budget backup preserves separate currencies and rejects duplicate category limits',()=>{
  const copy=structuredClone(backup) as {tables:Record<string,unknown>};
  const budgetRows=copy.tables.category_budgets as Array<Record<string,unknown>>;
  budgetRows.push({id:'550e8400-e29b-41d4-a716-446655440004',month:'2026-10-01',currency:'USD',category:'Moradia',limit_cents:50000,created_at:'2026-10-18T00:00:00.000Z',updated_at:'2026-10-18T00:00:00.000Z'});
  expect(parseAppBackup(JSON.stringify(copy)).tables.category_budgets.map(item=>item.currency)).toEqual(['BRL','USD']);
  budgetRows.push({...budgetRows[0],id:'550e8400-e29b-41d4-a716-446655440005'});
  expect(()=>parseAppBackup(JSON.stringify(copy))).toThrow('categorias de orçamento repetidas');
});

test('full app backup rejects files that omit a data group', () => {
  const incomplete = structuredClone(backup) as { tables: Record<string, unknown> };
  delete incomplete.tables.category_budgets;
  expect(() => parseAppBackup(JSON.stringify(incomplete))).toThrow('tabelas esperadas');
});

test('older complete backups keep working with default reminder preferences', () => {
  const legacy = structuredClone(backup) as { tables: Record<string, unknown> };
  delete legacy.tables.finance_notification_preferences;
  expect(parseAppBackup(JSON.stringify(legacy)).tables.finance_notification_preferences.days_ahead).toBe(14);
});

test('older complete backups without workout plans remain importable', () => {
  const legacy = structuredClone(backup) as { tables: Record<string, unknown> };
  delete legacy.tables.training_plans;
  expect(parseAppBackup(JSON.stringify(legacy)).tables.training_plans).toEqual([]);
});

test('workout additions survive complete backup parsing',()=>{
  const copy=structuredClone(backup);
  const state=copy.tables.training_plans[0].state;
  state.measures=[{id:'measure',date:'2026-10-19',weightKg:82}];
  state.cardio=[{id:'cardio',date:'2026-10-19',mode:'Corrida',minutes:30,intensity:'Moderada',distanceKm:5,heartRate:140}];
  state.targets=[{id:'target',type:'cardio_minutes',start:'2026-10-01',deadline:'2026-10-31',initial:0,target:90}];
  const parsed=parseAppBackup(JSON.stringify(copy));
  expect(parsed.tables.training_plans[0].state.measures).toEqual(state.measures);
  expect(parsed.tables.training_plans[0].state.cardio).toEqual(state.cardio);
  expect(parsed.tables.training_plans[0].state.targets).toEqual(state.targets);
});

test('agenda events round-trip and reject unsupported reminder times',()=>{
  const copy=structuredClone(backup) as {tables:Record<string,unknown>};
  copy.tables.agenda_events=[{id:'550e8400-e29b-41d4-a716-446655440003',title:'Consulta',notes:'Levar exames',starts_at:'2026-10-20T13:00:00.000Z',duration_minutes:30,reminder_minutes:15,created_at:'2026-10-18T00:00:00.000Z',updated_at:'2026-10-18T00:00:00.000Z'}];
  expect(parseAppBackup(JSON.stringify(copy)).tables.agenda_events[0]).toMatchObject({title:'Consulta',reminder_minutes:15});
  const invalid=structuredClone(copy) as {tables:{agenda_events:Array<Record<string,unknown>>}};
  invalid.tables.agenda_events[0].reminder_minutes=10;
  expect(()=>parseAppBackup(JSON.stringify(invalid))).toThrow('compromissos inválidos');
});

test('full app backup rejects workout plans with mismatched weekdays', () => {
  const invalid = structuredClone(backup) as { tables: Record<string, unknown> };
  const plans = invalid.tables.training_plans as Array<{ state: ReturnType<typeof createTrainingPlan> }>;
  plans[0].state.profile.weekdays = [1, 3];
  expect(() => parseAppBackup(JSON.stringify(invalid))).toThrow('inválido');
});

test('full app backup rejects invalid reminder preferences', () => {
  const invalid = structuredClone(backup) as { tables: Record<string, unknown> };
  invalid.tables.finance_notification_preferences = { days_ahead: 5, excluded_account_ids: [], excluded_card_ids: [], updated_at: '2026-10-18T00:00:00.000Z' };
  expect(() => parseAppBackup(JSON.stringify(invalid))).toThrow('antecedência');
});
