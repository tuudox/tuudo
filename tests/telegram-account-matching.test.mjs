import test from 'node:test';
import assert from 'node:assert/strict';
import { removeAccountMention, resolveExpenseAccount } from '../supabase/functions/telegram-bot/account-matching.mjs';

const accounts = [
  { id: 'itau', name: 'Itaú', currency: 'BRL' },
  { id: 'nubank', name: 'Nubank', currency: 'BRL' },
  { id: 'usd', name: 'Itaú USD', currency: 'USD' },
];

test('selects the named account by normalized bank name instead of defaulting to the first account', () => {
  const result = resolveExpenseAccount(accounts, 'Gastei R$10,00 no Itaú lanche filho');
  assert.equal(result.status, 'matched');
  assert.equal(result.account.id, 'itau');
  assert.equal(removeAccountMention('no Itaú lanche filho', result.label), 'lanche filho');
});

test('keeps the first active BRL account as default only when no account is named', () => {
  const result = resolveExpenseAccount(accounts, 'Gastei R$10,00 no lanche');
  assert.equal(result.status, 'unspecified');
  assert.equal(result.account.id, 'itau');
});

test('does not silently fall back when a named bank is not available', () => {
  const result = resolveExpenseAccount(accounts, 'Gastei R$10,00 no Bradesco');
  assert.equal(result.status, 'unavailable');
  assert.equal(result.hint, 'bradesco');
});

test('requires clarification when more than one account matches a named bank', () => {
  const result = resolveExpenseAccount([
    { id: 'itau1', name: 'Itaú Corrente', currency: 'BRL' },
    { id: 'itau2', name: 'Itaú Poupança', currency: 'BRL' },
  ], 'Gastei R$10,00 no Itaú');
  assert.equal(result.status, 'ambiguous');
});
