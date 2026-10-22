import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFinanceDueAlerts, formatDueDateStatus } from '../supabase/functions/_shared/finance-due-alerts.mjs';

const state = {
  accounts: [{ id: 'checking', name: 'Itaú', currency: 'BRL' }, { id: 'broker', name: 'Nomad', currency: 'USD' }],
  movements: [
    { id: 'bill', accountId: 'checking', title: 'Luz', type: 'despesa', status: 'pendente', date: '2026-10-24', cents: 18000 },
    { id: 'broker-bill', accountId: 'broker', title: 'Investimento', type: 'despesa', status: 'pendente', date: '2026-10-23', cents: 5000 },
    { id: 'paid', accountId: 'checking', title: 'Já paga', type: 'despesa', status: 'pago', date: '2026-10-23', cents: 5000 },
    { id: 'card-payment', accountId: 'checking', title: 'Reserva da fatura', type: 'despesa', status: 'pendente', date: '2026-10-24', cents: 5000 },
  ],
  cards: [{ id: 'card', name: 'Cartão Bradesco', dueDay: 25 }],
  charges: [{ id: 'charge', cardId: 'card', month: '2026-10', status: 'aberta', cents: 10000 }],
  invoiceLinks: [{ cardId: 'card', month: '2026-10', movementIds: ['card-payment'], adjustments: [{ cents: -1000 }] }],
};

test('summarizes pending bills and only the remaining open invoice balance', () => {
  const alerts = buildFinanceDueAlerts(state, { days_ahead: 14, excluded_account_ids: [], excluded_card_ids: [] }, '2026-10-22');
  assert.deepEqual(alerts.map(({ key, daysUntilDue, cents, description }) => ({ key, daysUntilDue, cents, description })), [
    { key: 'movement:bill', daysUntilDue: 2, cents: 18000, description: 'Luz' },
    { key: 'card:card:2026-10', daysUntilDue: 3, cents: 4000, description: 'Fatura Cartão Bradesco' },
  ]);
});

test('honors exclusions and formats overdue and upcoming accounts', () => {
  const alerts = buildFinanceDueAlerts(state, { days_ahead: 14, excluded_account_ids: ['checking'], excluded_card_ids: ['card'] }, '2026-10-22');
  assert.deepEqual(alerts, []);
  assert.equal(formatDueDateStatus(0), 'vence hoje');
  assert.equal(formatDueDateStatus(1), 'vence em 1 dia');
  assert.equal(formatDueDateStatus(-2), 'vencida há 2 dias');
});
