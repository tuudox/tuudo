import { test, expect } from '@playwright/test';
import { parseAppBackup } from '../src/features/data/backup';

const id = '550e8400-e29b-41d4-a716-446655440000';
const backup = {
  format: 'tuudo.app.backup', version: 1, exported_at: '2026-10-18T01:00:00.000Z',
  tables: {
    tasks: [{ id, title: 'Organizar semana', done: false, version: 1, created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    category_budgets: [{ id: '550e8400-e29b-41d4-a716-446655440001', month: '2026-10-01', category: 'Moradia', limit_cents: 120000, created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    finance_notification_preferences: { days_ahead: 7, excluded_account_ids: ['checking'], excluded_card_ids: ['card-1'], updated_at: '2026-10-18T00:00:00.000Z' },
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
  expect(parsed.tables.finance_snapshot?.state.imported).toBe(false);
  expect(parsed.tables.finance_snapshot?.state.investments).toEqual([{ id: 'inv-1', ticker: 'TESTE' }]);
  expect(parsed.tables.finance_snapshot?.state.exchanges).toEqual([{ id: 'fx-1', rate: 1 }]);
  expect(parsed.tables.finance_snapshot?.state.statementImports?.[0].rows[0].description).toBe('Tarifa');
  expect(parsed.tables.finance_notification_preferences).toMatchObject({ days_ahead: 7, excluded_account_ids: ['checking'], excluded_card_ids: ['card-1'] });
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

test('full app backup rejects invalid reminder preferences', () => {
  const invalid = structuredClone(backup) as { tables: Record<string, unknown> };
  invalid.tables.finance_notification_preferences = { days_ahead: 5, excluded_account_ids: [], excluded_card_ids: [], updated_at: '2026-10-18T00:00:00.000Z' };
  expect(() => parseAppBackup(JSON.stringify(invalid))).toThrow('antecedência');
});
