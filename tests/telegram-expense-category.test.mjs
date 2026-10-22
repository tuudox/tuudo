import test from 'node:test';
import assert from 'node:assert/strict';
import { inferExpenseCategory } from '../supabase/functions/telegram-bot/expense-category.mjs';

test('classifies common Portuguese expense descriptions regardless of accents or case', () => {
  assert.equal(inferExpenseCategory('GNV', 'Gastei R$64,16 no cartão Bradesco'), 'Transporte');
  assert.equal(inferExpenseCategory('ALMOÇO', 'paguei no cartão'), 'Alimentação');
  assert.equal(inferExpenseCategory('Drogaria', 'comprei remédio'), 'Saúde');
  assert.equal(inferExpenseCategory('Supermercados Mundial', 'Pagamento em loja física'), 'Alimentação');
});

test('keeps Outros for descriptions without a reliable category signal', () => {
  assert.equal(inferExpenseCategory('Compra diversa'), 'Outros');
});
