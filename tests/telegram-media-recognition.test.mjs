import test from 'node:test';
import assert from 'node:assert/strict';
import { parseImageReceipt } from '../supabase/functions/telegram-bot/media-recognition.mjs';

test('reads a clear receipt result and normalizes optional fields', () => {
  assert.deepEqual(parseImageReceipt(JSON.stringify({ amount_cents: 17963, merchant: 'Supermercado Mundial', date: '2026-10-21', notes: '', confidence: 0.92 }), '2026-10-22'), {
    title: 'Supermercado Mundial', cents: 17963, date: '2026-10-21', notes: '', status: 'pago',
  });
});

test('uses today when the receipt date is missing or malformed', () => {
  assert.equal(parseImageReceipt(JSON.stringify({ amount_cents: 6400, merchant: 'Mercado', date: 'ontem', confidence: 0.8 }), '2026-10-22').date, '2026-10-22');
});

test('rejects uncertain or incomplete receipt extraction instead of inventing an expense', () => {
  assert.equal(parseImageReceipt(JSON.stringify({ amount_cents: 2000, merchant: 'Loja', confidence: 0.4 }), '2026-10-22'), null);
  assert.equal(parseImageReceipt(JSON.stringify({ amount_cents: 2000, merchant: 'Loja' }), '2026-10-22'), null);
  assert.equal(parseImageReceipt(JSON.stringify({ amount_cents: 0, merchant: 'Loja', confidence: 0.9 }), '2026-10-22'), null);
  assert.equal(parseImageReceipt('not json', '2026-10-22'), null);
});
