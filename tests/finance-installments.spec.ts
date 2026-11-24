import { expect, test } from '@playwright/test';
import { summarizeInstallments } from '../src/features/finance/card-installments';
import { saveCardPurchase } from '../src/features/finance/entry-actions';
import type { CardCharge, FinanceData } from '../src/features/finance/finance-data';

const original: CardCharge = {
  id: 'first', purchaseId: 'phone', cardId: 'visa', title: 'Celular', category: 'Compras',
  date: '2026-11-01', month: '2026-11', installment: 1, installments: 2, cents: 12345, status: 'paga',
};
const upcoming: CardCharge = { ...original, id: 'second', month: '2026-12', installment: 2, cents: 12344, status: 'aberta' };
const card: FinanceData['cards'][number] = { id: 'visa', name: 'Cartão Visa', bank: 'Banco', limit: 200000, closingDay: 10, dueDay: 17, active: true };

const withCharges = (charges: CardCharge[]): FinanceData => ({
  imported: true, balanceDate: null, accounts: [], movements: [], transfers: [], cards: [card], charges,
});
const withInvoicePayment = (cents: number, status: 'pago' | 'pendente' = 'pago'): FinanceData => ({
  ...withCharges([{ ...original, status: 'aberta' }, upcoming]),
  accounts: [{ id: 'bank', name: 'Conta bancária', currency: 'BRL', balance: 100000 }],
  movements: [{ id: 'payment', title: 'Pagamento da fatura', type: 'despesa', accountId: 'bank', date: '2026-11-17', category: 'Fatura', cents, status }],
  invoiceLinks: [{ cardId: card.id, month: original.month, accountId: 'bank', movementIds: ['payment'] }],
});

test('only fully settled invoices make open installments count as paid', () => {
  const settled = withInvoicePayment(original.cents);
  const result = summarizeInstallments(settled);
  expect(result.purchases[0]).toMatchObject({ paid: 1, remaining: 1, next: upcoming });
  expect(result.outstanding).toBe(upcoming.cents);
  expect(result.months.has(original.month)).toBe(false);
  expect(settled.charges[0].status).toBe('aberta');
  expect(summarizeInstallments(withInvoicePayment(original.cents - 1)).outstanding).toBe(original.cents + upcoming.cents);
  expect(summarizeInstallments(withInvoicePayment(original.cents, 'pendente')).outstanding).toBe(original.cents + upcoming.cents);
});

test('manual invoice selection protects paid invoices when backdating a card purchase', () => {
  const data = withInvoicePayment(original.cents);
  const purchase = {
    id: 'backdated', cardId: card.id, title: 'Compra antiga', category: 'Casa',
    date: '2026-10-21', month: '2026-10', cents: 10000, installments: 1, invoiceOverride: true,
  };
  const single = saveCardPurchase(data, purchase);
  expect(single.charges.at(-1)).toMatchObject({ date: '2026-10-21', month: '2026-10' });
  expect(() => saveCardPurchase(data, { ...purchase, month: '2026-11' })).toThrow('fatura já está paga');
  expect(() => saveCardPurchase(data, { ...purchase, installments: 2 })).toThrow('cairia em uma fatura já paga');
  const recurring = saveCardPurchase(data, { ...purchase, recurring: true });
  expect(recurring.cardRecurring?.[0].skippedMonths).toEqual(['2026-11']);
  expect(recurring.charges.filter(charge => charge.recurringId === purchase.id).map(charge => charge.month)).not.toContain('2026-11');
});

test('installments retain unlinked records and exclude credits, recurring and single charges', () => {
  const legacy = { ...upcoming, id: 'legacy', purchaseId: undefined };
  const otherCard = { ...upcoming, id: 'other-card', cardId: 'mastercard' };
  const refund = { ...upcoming, id: 'refund', cents: -1000, refundOf: upcoming.id };
  const single = { ...upcoming, id: 'single', installments: 1 };
  const recurring = { ...upcoming, id: 'recurring', recurringId: 'subscription' };
  const result = summarizeInstallments(withCharges([original, upcoming, legacy, otherCard, refund, single, recurring]));
  expect(result.purchases).toHaveLength(3);
  expect(result.outstanding).toBe(37032);
  expect(Object.fromEntries(result.months)).toEqual({ '2026-12': 37032 });
  expect(result.purchases.find(purchase => purchase.first.id === original.id)).toMatchObject({
    paid: 1, remaining: 1, total: 24689, outstanding: 12344, next: upcoming,
  });
});

test('parcelamentos shows the grouped purchase and opens its card and invoice month on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date('2026-11-23T12:00:00Z') });
  await page.addInitScript(() => {
    const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
  });
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**', route => route.fulfill({ json: [] }));
  const writes: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && ['/rest/v1/finance_snapshots', '/rest/v1/finance_notification_preferences'].includes(path)) writes.push(path);
  });
  const state = withInvoicePayment(original.cents);
  await page.route('**/rest/v1/finance_snapshots*', route => route.fulfill({ json: { state } }));
  await page.goto('/financas');
  await expect(page.locator('.finance-mobile-menu summary')).toBeVisible();
  await page.clock.runFor(1000);
  expect(writes).toEqual([]);
  await expect(page.getByText('Salvando alterações na sua conta…')).toHaveCount(0);
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button', { name: 'Parcelamentos' }).click();
  await expect(page.getByRole('heading', { name: 'Parcelamentos' })).toBeVisible();
  const header = page.locator('.installments-heading');
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const aligned = await header.evaluate(element => {
      const title = element.querySelector('h2')!.getBoundingClientRect();
      const description = element.querySelector('p')!.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return title.bottom <= description.top && Math.abs(title.left - description.left) < 1 && description.bottom <= box.bottom;
    });
    expect(aligned).toBe(true);
    const summaryEdges = await page.locator('.installments-summary dd').evaluateAll(values => values.map(value => value.getBoundingClientRect().right));
    expect(summaryEdges).toHaveLength(3);
    expect(new Set(summaryEdges).size).toBe(1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText('1 paga · 1 em aberto', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Ver parcelas deste mês/ }).click();
  await expect(page.getByRole('region', { name: 'Parcelas em aberto de novembro de 2026' })).toContainText('Nenhuma parcela em aberto');
  await page.getByText('Compromissos por mês', { exact: true }).click();
  const december = page.getByRole('button', { name: /dezembro de 2026/ });
  await december.click();
  const monthItems = page.getByRole('region', { name: 'Parcelas em aberto de dezembro de 2026' });
  await expect(monthItems).toContainText('Celular');
  await expect(monthItems).toContainText('Parcela 2/2');
  await expect(monthItems).not.toContainText('Parcela 1/2');
  await december.click();
  await expect(monthItems).toHaveCount(0);
  const purchase = page.locator('.installments-purchase');
  await purchase.locator('summary').click();
  await expect(purchase.getByText('Parcela 1/2')).toBeVisible();
  await expect(purchase.getByText('Parcela 2/2')).toBeVisible();
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const columns = await purchase.locator('.installments-detail li').evaluateAll(rows =>
      rows.map(row => [...row.children].map(cell => cell.getBoundingClientRect().right)));
    expect(columns[0]).toEqual(columns[1]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await purchase.getByRole('button', { name: /Abrir fatura de dezembro/ }).click();
  await expect(page.getByRole('heading', { name: 'Faturas de dezembro de 2026' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Cartão', exact: true })).toHaveValue('visa');
});

test('purchases sort by remaining installment count before invoice month', () => {
  const early = { ...original, id: 'early', purchaseId: 'early-plan', status: 'aberta' as const };
  const earlyNext = { ...early, id: 'early-next', installment: 2, month: '2026-12' };
  const result = summarizeInstallments(withCharges([early, earlyNext, original, upcoming]));
  expect(result.purchases.map(purchase => purchase.remaining)).toEqual([1, 2]);
});
