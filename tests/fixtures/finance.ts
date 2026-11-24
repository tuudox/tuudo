import type { FinanceData } from '../../src/features/finance/finance-data';

export const demoFinance: FinanceData = {
  imported: false,
  balanceDate: '2026-10-17',
  transfers: [],
  cards: [
    { id: 'card-a', name: 'Cartão do dia a dia', bank: 'Banco exemplo', limit: 800000, closingDay: 20, dueDay: 28, active: true },
    { id: 'card-b', name: 'Cartão de viagens', bank: 'Banco exemplo', limit: 1200000, closingDay: 5, dueDay: 12, active: true },
  ],
  charges: [
    { id: 'cc1', cardId: 'card-a', title: 'Supermercado', category: 'Alimentação', date: '2026-10-10', month: '2026-10', installment: 1, installments: 1, cents: 32640, status: 'aberta' },
    { purchaseId:'demo-computer', id: 'cc2', cardId: 'card-a', title: 'Computador', category: 'Casa', date: '2026-08-10', month: '2026-10', installment: 3, installments: 6, cents: 45000, status: 'aberta' },
    { purchaseId:'demo-computer', id: 'cc3', cardId: 'card-a', title: 'Computador', category: 'Casa', date: '2026-08-10', month: '2026-11', installment: 4, installments: 6, cents: 45000, status: 'aberta' },
    { purchaseId:'demo-computer', id: 'cc4', cardId: 'card-a', title: 'Computador', category: 'Casa', date: '2026-08-10', month: '2026-12', installment: 5, installments: 6, cents: 45000, status: 'aberta' },
    { purchaseId:'demo-computer', id: 'cc5', cardId: 'card-a', title: 'Computador', category: 'Casa', date: '2026-08-10', month: '2027-01', installment: 6, installments: 6, cents: 45000, status: 'aberta' },
    { id: 'cc6', cardId: 'card-b', title: 'Hospedagem', category: 'Viagens', date: '2026-09-20', month: '2026-10', installment: 1, installments: 1, cents: 68000, status: 'paga' },
  ],
  accounts: [{ id: 'a', name: 'Conta do dia a dia', currency: 'BRL', balance: 842050 }, { id: 'b', name: 'Reserva', currency: 'BRL', balance: 1200000 }],
  movements: [
    { id: '1', accountId: 'a', category: 'Trabalho', title: 'Salário', date: '2026-10-05', cents: 650000, type: 'receita', status: 'pago' },
    { id: '2', accountId: 'a', category: 'Moradia', title: 'Aluguel', date: '2026-10-08', cents: 180000, type: 'despesa', status: 'pago' },
    { id: '3', accountId: 'a', category: 'Alimentação', title: 'Supermercado', date: '2026-10-16', cents: 18690, type: 'despesa', status: 'pago' },
    { id: '4', accountId: 'a', category: 'Serviços', title: 'Internet', date: '2026-10-22', cents: 12990, type: 'despesa', status: 'pendente' },
    { id: '5', accountId: 'a', category: 'Saúde', title: 'Consulta', date: '2026-10-28', cents: 25000, type: 'despesa', status: 'pendente' },
  ],
  investments: [],
};

export async function seedFinanceAccount(page: import('@playwright/test').Page) {
  const id = '11111111-1111-4111-8111-111111111111';
  await page.clock.setFixedTime(new Date('2026-10-17T15:00:00Z'));
  await page.addInitScript(userId => {
    const user={id:userId,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
  }, id);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**', route => route.fulfill({ json: [] }));
  let state = structuredClone(demoFinance);
  await page.route('**/rest/v1/finance_snapshots*', route => {
    if (route.request().method() === 'POST') {
      state = route.request().postDataJSON().state;
      return route.fulfill({ status: 201 });
    }
    return route.fulfill({ json: { state } });
  });
}

export async function selectFinanceView(page: import('@playwright/test').Page, name: string) {
  await page.locator('.finance-navigation:visible, .finance-mobile-menu:visible').first().waitFor();
  const mobile = page.locator('.finance-mobile-menu');
  const isMobile = await mobile.isVisible();
  if (isMobile) await mobile.locator('summary').click();
  const nav = isMobile ? mobile : page.getByRole('navigation', { name: 'Visões financeiras' });
  await nav.getByRole('button', { name, exact: true }).click();
}
