import {test, expect} from '@playwright/test';
import {parseFinanceBackup, invoiceTotals, cardInvoiceStatus} from '../src/features/finance/finance-data';

const backup = {metadata:{gerado_em:'2026-10-17T12:00:00Z'},dados:{accounts:[],categories:[],transactions:[],credit_cards:[{id:'c',nome:'Cartão teste',banco:'Banco teste',limite:5000,fechamento_dia:15,vencimento_dia:25,ativo:true}],card_transactions:[
  {id:'p1',card_id:'c',descricao:'Compra parcelada',data_compra:'2026-09-01',fatura_referencia:'2026-10',parcela_atual:2,parcelas:3,valor_parcela:100.25,valor_total:300.75,status:'aberta'},
  {id:'p2',card_id:'c',descricao:'Compra parcelada',data_compra:'2026-09-01',fatura_referencia:'2026-11',parcela_atual:3,parcelas:3,valor_parcela:100.25,valor_total:300.75,status:'aberta'},
  {id:'p3',card_id:'c',descricao:'Compra paga',data_compra:'2026-10-01',fatura_referencia:'2026-10',parcela_atual:1,parcelas:1,valor_parcela:50,valor_total:50,status:'paga'},
]}};
test('invoice uses installment amount and reference month; rejects broken card links',()=>{
  const parsed=parseFinanceBackup(JSON.stringify(backup));
  expect(invoiceTotals(parsed.charges.filter(c=>c.month==='2026-10'))).toEqual({total:15025,open:10025,paid:5000});
  expect(invoiceTotals(parsed.charges.filter(c=>c.month==='2026-11'))).toEqual({total:10025,open:10025,paid:0});
  expect(cardInvoiceStatus([],0)).toBe('Sem lançamentos no mês');
  expect(cardInvoiceStatus([{status:'aberta',cents:10000}],10000)).toBe('Fatura em aberto');
  expect(cardInvoiceStatus([{status:'aberta',cents:10000},{status:'paga',cents:5000}],10000)).toBe('Pagamento parcial');
  expect(cardInvoiceStatus([{status:'paga',cents:10000}],0)).toBe('Fatura paga');
  expect(cardInvoiceStatus([{status:'aberta',cents:10000}],0)).toBe('Fatura paga');
  const invalid=structuredClone(backup);invalid.dados.card_transactions[0].card_id='missing';
  expect(()=>parseFinanceBackup(JSON.stringify(invalid))).toThrow('cartões ausentes');
  invalid.dados.card_transactions[0].card_id='c';invalid.dados.card_transactions[0].parcela_atual=4;
  expect(()=>parseFinanceBackup(JSON.stringify(invalid))).toThrow('numeração inválida');
});
test('card invoices show payment status, allow future navigation and fit mobile layout',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440023';
  await page.clock.setFixedTime(new Date('2026-10-17T15:00:00Z'));
  const state={imported:true,balanceDate:'2026-10-17',accounts:[],movements:[],transfers:[],investments:[],cards:[{id:'c',name:'Cartão teste',bank:'Banco teste',limit:500000,closingDay:15,dueDay:25,active:true}],charges:[
    {id:'p1',cardId:'c',title:'Compra parcelada',category:'Teste',date:'2026-09-01',month:'2026-10',installment:2,installments:3,cents:10025,status:'aberta'},
    {id:'p2',cardId:'c',title:'Compra parcelada',category:'Teste',date:'2026-09-01',month:'2026-11',installment:3,installments:3,cents:10025,status:'aberta'},
    {id:'p3',cardId:'c',title:'Compra paga',category:'Teste',date:'2026-10-01',month:'2026-10',installment:1,installments:1,cents:5000,status:'paga'},
  ],invoiceLinks:[]};
  await page.addInitScript(id=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/finance_snapshots*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.getByRole('button',{name:'Faturas',exact:true}).click();
  await expect(page.locator('.cards-invoice-summary>div>strong')).toHaveText(/150,25/);
  await expect(page.getByText('Pagamento parcial',{exact:true})).toBeVisible();
  await expect(page.getByText('Parcela 2 de 3',{exact:true})).toBeVisible();
  await page.getByLabel('Situação da compra').selectOption('paga');
  await expect(page.locator('.finance-movement')).toHaveCount(1);
  await page.getByLabel('Situação da compra').selectOption('todos');
  await page.getByLabel('Buscar compras').fill('parcelada');
  await expect(page.locator('.finance-movement')).toHaveCount(1);
  await page.getByLabel('Buscar compras').fill('');
  await page.getByRole('button',{name:'Ver fatura de novembro de 2026'}).click();
  await expect(page.locator('.cards-invoice-summary>div>strong')).toHaveText(/100,25/);
  await expect(page.getByText('Parcela 3 de 3',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Próxima fatura',exact:true}).click();
  await expect(page.getByText('Nenhuma compra com esses filtros.',{exact:false})).toBeVisible();
  await page.reload();
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Faturas',exact:true}).click();
  await expect(page.locator('.cards-invoice-summary>div>strong')).toHaveText(/150,25/);
});
