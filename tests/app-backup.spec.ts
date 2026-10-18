import { test, expect } from '@playwright/test';
import { parseAppBackup } from '../src/features/data/backup';

const id = '550e8400-e29b-41d4-a716-446655440000';
const backup = {
  format: 'tuudo.app.backup', version: 1, exported_at: '2026-10-18T01:00:00.000Z',
  tables: {
    tasks: [{ id, title: 'Organizar semana', done: false, version: 1, created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    category_budgets: [{ id: '550e8400-e29b-41d4-a716-446655440001', month: '2026-10-01', category: 'Moradia', limit_cents: 120000, created_at: '2026-10-18T00:00:00.000Z', updated_at: '2026-10-18T00:00:00.000Z' }],
    finance_snapshot: { schema_version: 1, updated_at: '2026-10-18T00:00:00.000Z', state: {
      accounts: [], movements: [], transfers: [], cards: [], charges: [], imported: false, balanceDate: null,
      cardRecurring: [], invoiceLinks: [], investments: [{ id: 'inv-1', ticker: 'TESTE' }], exchanges: [{ id: 'fx-1', rate: 1 }],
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
});

test('full app backup rejects files that omit a data group', () => {
  const incomplete = structuredClone(backup) as { tables: Record<string, unknown> };
  delete incomplete.tables.category_budgets;
  expect(() => parseAppBackup(JSON.stringify(incomplete))).toThrow('tabelas esperadas');
});
