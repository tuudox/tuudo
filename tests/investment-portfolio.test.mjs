import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyPositionMovement, investmentPositionsFromState, lastKnownInvestmentQuote, replayInvestmentPositions } from '../supabase/functions/investment-daily-digest/portfolio.mjs';

test('replays purchases and sales and groups holdings by ticker', () => {
  const positions = investmentPositionsFromState({
    investments: [{ id: 'old', ticker: 'PETR4', name: 'Petrobras', quantity: 10, currency: 'BRL', broker: 'Rico', currentValueBrl: 30000, costValueBrl: 25000, active: true }],
    investmentOperations: [
      { id: 'buy', kind: 'compra', date: '2026-10-20', ticker: 'PETR4', name: 'Petrobras', assetType: 'Ações', quantity: 2, amountCents: 7000, feeCents: 0, currency: 'BRL', fxRateToBrl: 1, broker: 'Rico' },
      { id: 'sell', kind: 'venda', date: '2026-10-21', ticker: 'PETR4', quantity: 1, broker: 'Rico' },
    ],
  });
  assert.equal(positions.length, 1);
  assert.equal(positions[0].quantity, 11);
});

test('keeps all active BRL positions and computes per-position movement in BRL', () => {
  const positions = investmentPositionsFromState({ investments: [
    { id: 'br', ticker: 'VALE3', quantity: 2, currency: 'BRL', broker: 'Rico', active: true },
    { id: 'cash', ticker: 'USD', quantity: 3, currency: 'BRL', broker: 'Rico', active: true },
    { id: 'us', ticker: 'MELI', quantity: 1, currency: 'USD', broker: 'Nomad', active: true },
  ] });
  assert.deepEqual(positions.map(item => item.ticker).sort(), ['MELI', 'USD', 'VALE3']);
  assert.deepEqual(dailyPositionMovement({ quantity: 2 }, { price: 12, currency: 'BRL' }, { price: 10, currency: 'BRL' }), {
    valueCents: 2400, referenceCents: 2000, changeCents: 400, changePercent: 0.2,
  });
});

test('includes USD/BRL exchange movement in portfolio currency', () => {
  assert.equal(dailyPositionMovement(
    { quantity: 3 }, { price: 100, currency: 'USD', fxRateToBrl: 5.2 }, { price: 100, currency: 'USD', fxRateToBrl: 5 },
  ).changeCents, 6000);
});

test('uses the snapshot quote and does not value holdings from a separate history source', () => {
  const quote = lastKnownInvestmentQuote('MELI', [
    { ticker: 'MELI', price: 100, currency: 'USD', fxRateToBrl: 5.1, fetchedAt: '2026-10-17T18:00:00.000Z' },
  ], [
    { ticker: 'MELI', price: 98, currency: 'USD', fx_rate_to_brl: 5.2, snapshot_date: '2026-10-19' },
  ], '2026-10-21');
  assert.equal(quote.price, 100);
  assert.equal(quote.fxRateToBrl, 5.1);
  assert.equal(quote.source, undefined);
});

test('reports invalid operation kinds and quantities rather than silently skipping them', () => {
  const { issues } = replayInvestmentPositions({
    investments: [{ id: 'base', ticker: 'VALE3', quantity: 10, currency: 'BRL', broker: 'Rico', currentValueBrl: 10000, active: true }],
    investmentOperations: [
      { id: 'unknown', kind: 'transferencia', date: '2026-10-21', ticker: 'VALE3', quantity: 1, broker: 'Rico' },
      { id: 'bad-quantity', kind: 'venda', date: '2026-10-22', ticker: 'VALE3', quantity: 0, broker: 'Rico' },
    ],
  });
  assert.equal(issues.length, 2);
  assert.match(issues[0], /tipo desconhecido/);
  assert.match(issues[1], /quantidade inválida/);
});

test('does not use a saved quote from after the requested digest date', () => {
  const quote = lastKnownInvestmentQuote('MELI', [
    { ticker: 'MELI', price: 100, currency: 'USD', fxRateToBrl: 5.1, fetchedAt: '2026-10-22T12:00:00.000Z' },
  ], [], '2026-10-21');
  assert.equal(quote, null);
});

test('keeps the imported position value available as a fallback when no quote exists', () => {
  const positions = investmentPositionsFromState({ investments: [
    { id: 'm', ticker: 'MELI', name: 'Mercado Livre', quantity: 2, currency: 'USD', broker: 'Nomad', currentValueBrl: 125000, active: true },
    { id: 'm2', ticker: 'MELI', name: 'Mercado Livre', quantity: 1, currency: 'USD', broker: 'Rico', currentValueBrl: 62500, active: true },
  ] });
  assert.equal(positions[0].quantity, 3);
  assert.equal(positions[0].cachedValueBrlCents, 187500);
});

test('replays only operations on or after the balance base date', () => {
  const positions = investmentPositionsFromState({
    balanceDate: '2026-10-18',
    investments: [{ id: 'base', ticker: 'PETR4', quantity: 10, currency: 'BRL', broker: 'Rico', currentValueBrl: 10000, active: true }],
    investmentOperations: [
      { id: 'old-buy', kind: 'compra', date: '2026-10-17', ticker: 'PETR4', quantity: 100, amountCents: 50000, currency: 'BRL', fxRateToBrl: 1, broker: 'Rico' },
      { id: 'new-buy', kind: 'compra', date: '2026-10-20', ticker: 'PETR4', quantity: 2, amountCents: 2000, currency: 'BRL', fxRateToBrl: 1, broker: 'Rico' },
    ],
  });
  assert.equal(positions[0].quantity, 12);
});

test('replays transfers between broker accounts without changing the ticker total', () => {
  const positions = investmentPositionsFromState({
    balanceDate: '2026-10-18',
    investments: [
      { id: 'source', ticker: 'VALE3', quantity: 10, currency: 'BRL', broker: 'Rico', accountId: 'rico', currentValueBrl: 10000, costValueBrl: 8000, active: true },
      { id: 'target', ticker: 'VALE3', quantity: 2, currency: 'BRL', broker: 'XP', accountId: 'xp', currentValueBrl: 2500, costValueBrl: 2000, active: true },
    ],
    investmentTransfers: [{ id: 'move', date: '2026-10-21', ticker: 'VALE3', quantity: 4, fromBroker: 'Rico', toBroker: 'XP', fromAccountId: 'rico', toAccountId: 'xp' }],
  });
  assert.equal(positions.length, 1);
  assert.equal(positions[0].quantity, 12);
  assert.equal(positions[0].cachedValueBrlCents, 12500);
});

test('does not apply a sale that exceeds the available base position', () => {
  const { positions, issues } = replayInvestmentPositions({
    investments: [{ id: 'base', ticker: 'PETR4', quantity: 10, currency: 'BRL', broker: 'Rico', currentValueBrl: 10000, active: true }],
    investmentOperations: [{ id: 'bad-sale', kind: 'venda', date: '2026-10-21', ticker: 'PETR4', quantity: 11, broker: 'Rico' }],
  });
  assert.equal(positions[0].quantity, 10);
  assert.match(issues[0], /excede a posição disponível/);
});

test('reports a transfer that cannot be matched without changing portfolio quantities', () => {
  const { positions, issues } = replayInvestmentPositions({
    investments: [{ id: 'base', ticker: 'VALE3', quantity: 10, currency: 'BRL', broker: 'Rico', currentValueBrl: 10000, active: true }],
    investmentTransfers: [{ id: 'bad-move', date: '2026-10-21', ticker: 'VALE3', quantity: 12, fromBroker: 'Rico', toBroker: 'XP' }],
  });
  assert.equal(positions[0].quantity, 10);
  assert.match(issues[0], /quantidade excedente/);
});
