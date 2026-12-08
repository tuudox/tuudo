import { test, expect } from '@playwright/test';
import type { FinanceData } from '../src/features/finance/finance-data';
import { captureInvestmentHistory, investmentCashDelta, investmentOperationBrl, investmentPositions, investmentPerformance, investmentReplayIssues, mergeInvestmentQuotes, saveInvestmentOperation, saveManualInvestmentQuote, deleteInvestmentOperation } from '../src/features/finance/investment-actions';
import { parseAppBackup } from '../src/features/data/backup';
import { removeAccount } from '../src/features/finance/account-actions';
import { monthlyDividendHistory, monthlyPortfolioHistory, positionInsights } from '../src/features/finance/investment-insights';
import { investmentTaxReport } from '../src/features/finance/investment-tax-report';

const data:FinanceData={
  imported:true,balanceDate:'2026-10-17',
  accounts:[{id:'nomad',name:'NOMAD',currency:'USD',balance:25000},{id:'rico',name:'RICO',currency:'BRL',balance:120000}],
  movements:[],transfers:[],cards:[],charges:[],
  investments:[{id:'asset-aapl',ticker:'AAPL',name:'Apple',type:'Stocks',quantity:2,currency:'USD',broker:'NOMAD',accountId:'nomad',currentValueBrl:110000,costValueBrl:100000,active:true},{id:'asset-itub',ticker:'ITUB4',name:'Itaú Unibanco',type:'Ações',quantity:10,currency:'BRL',broker:'RICO',accountId:'rico',currentValueBrl:40000,costValueBrl:35000,active:true}],
  investmentOperations:[],
};

test('annual tax report reconstructs acquisition cost at year-end and flags undated holdings', () => {
  const operation = {
    id: 'buy', kind: 'compra' as const, date: '2025-12-20', ticker: 'NEW3', name: 'New',
    broker: 'RICO', assetType: 'Ações', currency: 'BRL' as const, quantity: 10,
    amountCents: 10000, feeCents: 100, fxRateToBrl: 1,
  };
  const snapshot = {
    ...data,
    investmentOperations: [
      operation,
      { ...operation, id: 'sell', kind: 'venda' as const, date: '2025-12-30', quantity: 2 },
      { ...operation, id: 'jcp', kind: 'dividendo' as const, dividendType: 'jcp' as const, date: '2025-12-31', quantity: 0 },
      { ...operation, id: 'next-buy', date: '2026-01-01' },
    ],
  };
  const report = investmentTaxReport(snapshot, 2025, '2026-10-18');
  expect(report.cutoff).toBe('2025-12-31');
  expect(report.positions).toMatchObject([{ ticker: 'NEW3', quantity: 8, costValueBrl: 8080 }]);
  expect(report.legacy).toHaveLength(2);
  expect(report.income).toMatchObject([{ id: 'jcp', label: 'JCP' }]);
  expect(report.issues.some(issue => issue.includes('IR retido'))).toBe(true);
  const afterBaseline = investmentTaxReport(snapshot, 2026, '2026-10-18');
  expect(afterBaseline.baselineDate).toBe('2026-10-17');
  expect(afterBaseline.positions).toEqual(expect.arrayContaining([expect.objectContaining({ ticker: 'AAPL', costValueBrl: 100000 })]));
});

test('investment ledger updates holdings for trades, isolates dividends and rejects overselling',()=>{
  let updated=saveInvestmentOperation(structuredClone(data),{id:'buy-1',kind:'compra',date:'2026-10-18',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:1,amountCents:10000,feeCents:100,currency:'USD',fxRateToBrl:5.5});
  expect(investmentPositions(updated).find(item=>item.ticker==='AAPL')).toMatchObject({quantity:3,currentValueBrl:165000,costValueBrl:155550});
  expect(updated.accounts.find(item=>item.id==='nomad')?.balance).toBe(14900);
  const purchase=updated.investmentOperations?.find(item=>item.id==='buy-1');
  expect(purchase&&investmentOperationBrl(purchase)).toBe(55550);
  updated=saveInvestmentOperation(updated,{id:'income-1',kind:'dividendo',date:'2026-10-19',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:0,amountCents:5000,feeCents:0,currency:'USD',fxRateToBrl:5.5,dividendType:'dividendo'});
  expect(investmentPositions(updated).find(item=>item.ticker==='AAPL')?.quantity).toBe(3);
  const dividend=updated.investmentOperations?.find(item=>item.id==='income-1');
  expect(dividend).toBeDefined();
  if(dividend)expect(investmentOperationBrl(dividend)).toBe(27500);
  expect(updated.accounts.find(item=>item.id==='nomad')?.balance).toBe(19900);
  updated=saveInvestmentOperation(updated,{id:'sell-1',kind:'venda',date:'2026-10-20',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:1,amountCents:12000,feeCents:100,currency:'USD',fxRateToBrl:5.5});
  expect(investmentPositions(updated).find(item=>item.ticker==='AAPL')).toMatchObject({quantity:2,currentValueBrl:110000});
  expect(updated.accounts.find(item=>item.id==='nomad')?.balance).toBe(31800);
  expect(()=>saveInvestmentOperation(updated,{kind:'venda',date:'2026-10-21',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:3,amountCents:12000,feeCents:0,currency:'USD',fxRateToBrl:5.5})).toThrow('excede a posição');
  const withoutPurchase=deleteInvestmentOperation(updated,'buy-1');
  expect(withoutPurchase.investmentOperations).toHaveLength(2);
  expect(investmentPositions(withoutPurchase).find(item=>item.ticker==='AAPL')?.quantity).toBe(1);
  expect(withoutPurchase.accounts.find(item=>item.id==='nomad')?.balance).toBe(41900);
  expect(()=>saveInvestmentOperation(data,{kind:'compra',date:'2026-10-16',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:1,amountCents:10000,feeCents:0,currency:'USD',fxRateToBrl:5.5})).toThrow('saldo-base');
});

test('investment replay skips operations before the balance date and reports inherited invalid sales',()=>{
  const snapshot:FinanceData={...structuredClone(data),balanceDate:'2026-10-18',investmentOperations:[
    {id:'legacy-buy',kind:'compra',date:'2026-10-17',broker:'RICO',accountId:'rico',ticker:'VALE3',name:'Vale',assetType:'Ações',quantity:20,amountCents:20000,feeCents:0,currency:'BRL',fxRateToBrl:1},
    {id:'invalid-sale',kind:'venda',date:'2026-10-20',broker:'RICO',accountId:'rico',ticker:'ITUB4',name:'Itaú Unibanco',assetType:'Ações',quantity:11,amountCents:10000,feeCents:0,currency:'BRL',fxRateToBrl:1},
  ]};
  expect(investmentPositions(snapshot).find(item=>item.ticker==='VALE3')).toBeUndefined();
  expect(investmentPositions(snapshot).find(item=>item.ticker==='ITUB4')?.quantity).toBe(10);
  expect(investmentReplayIssues(snapshot)).toEqual([expect.stringContaining('excede a posição disponível')]);
});

test('investment performance shows gain, loss and unavailable percentages correctly',()=>{
  expect(investmentPerformance({currentValueBrl:110000,costValueBrl:100000})).toEqual({gainLossBrl:10000,percent:0.1});
  expect(investmentPerformance({currentValueBrl:90000,costValueBrl:100000})).toEqual({gainLossBrl:-10000,percent:-0.1});
  expect(investmentPerformance({currentValueBrl:10000,costValueBrl:0})).toEqual({gainLossBrl:10000,percent:undefined});
});

test('investment insights rank by native return and aggregate registered dividends by month',()=>{
  const positions=investmentPositions(structuredClone(data));
  const insights=positionInsights(positions);
  expect(insights.profitable).toBe(2);
  expect(insights.losing).toBe(0);
  expect(insights.best?.position.ticker).toBe('ITUB4');
  expect(insights.worst?.position.ticker).toBe('AAPL');
  const operations=[
    {id:'usd-dividend',kind:'dividendo' as const,date:'2026-10-10',broker:'NOMAD',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:0,amountCents:1000,feeCents:0,currency:'USD' as const,fxRateToBrl:5.5},
    {id:'brl-dividend',kind:'dividendo' as const,date:'2026-10-11',broker:'RICO',ticker:'ITUB4',name:'Itaú',assetType:'Ações',quantity:0,amountCents:4000,feeCents:0,currency:'BRL' as const,fxRateToBrl:1},
  ];
  const months=monthlyDividendHistory(operations,new Date(2026,9,19));
  expect(months).toHaveLength(12);
  expect(months.at(-1)).toMatchObject({key:'2026-10',cents:9500});
  expect(months.at(-2)).toMatchObject({key:'2026-09',cents:0});
});

test('portfolio history starts only with quoted positions and updates its daily point',()=>{
  const noQuotes=structuredClone(data);
  expect(captureInvestmentHistory(noQuotes,'2026-10-19')).toBe(noQuotes);
  const partial=mergeInvestmentQuotes(noQuotes,[{ticker:'AAPL',price:120,currency:'USD',fxRateToBrl:5,fetchedAt:new Date().toISOString(),marketTime:'2026-10-19'}]);
  expect(partial.investmentHistory).toBeUndefined();
  const quoted=mergeInvestmentQuotes(noQuotes,[
    {ticker:'AAPL',price:120,currency:'USD',fxRateToBrl:5,fetchedAt:new Date().toISOString(),marketTime:'2026-10-19'},
    {ticker:'ITUB4',price:50,currency:'BRL',fetchedAt:new Date().toISOString(),marketTime:'2026-10-19'},
  ]);
  const first=captureInvestmentHistory(quoted,'2026-10-19');
  expect(first.investmentHistory).toHaveLength(2);
  expect(first.investmentHistory).toContainEqual({date:'2026-10-19',valueBrl:170000,costBrl:135000,quotesAsOf:'2026-10-19',assetCount:2});
  const revised=mergeInvestmentQuotes(first,[{ticker:'ITUB4',price:55,currency:'BRL',fetchedAt:new Date().toISOString(),marketTime:'2026-10-19'}]);
  expect(revised.investmentHistory).toHaveLength(2);
  expect(revised.investmentHistory).toContainEqual({date:'2026-10-19',valueBrl:170000,costBrl:135000,quotesAsOf:'2026-10-19',assetCount:2});
  expect(revised.investmentHistory?.at(-1)).toMatchObject({valueBrl:175000,costBrl:135000});
});

test('portfolio chart shows the latest snapshot of each month',()=>{
  const points=[
    {date:'2025-11-30',valueBrl:10000,costBrl:9000,quotesAsOf:'2025-11-30',assetCount:1},
    {date:'2025-12-01',valueBrl:11000,costBrl:9000,quotesAsOf:'2025-12-01',assetCount:1},
    {date:'2025-12-31',valueBrl:12500,costBrl:10000,quotesAsOf:'2025-12-31',assetCount:1},
  ];
  expect(monthlyPortfolioHistory(points)).toEqual([points[0],points[2]]);
});

test('B3 quotes update market valuation without changing the recorded cost or cash ledger',()=>{
  const updated=mergeInvestmentQuotes(structuredClone(data),[{ticker:'ITUB4',price:50,currency:'BRL',fetchedAt:'2026-10-18T12:00:00.000Z',marketTime:'2026-10-18T11:30:00.000Z'}]);
  const position=investmentPositions(updated).find(item=>item.ticker==='ITUB4');
  expect(position).toMatchObject({currentValueBrl:50000,costValueBrl:35000});
  expect(investmentPerformance(position!)).toEqual({gainLossBrl:15000,percent:15000/35000});
  expect(updated.accounts).toEqual(data.accounts);
});

test('US quote converts the position to BRL while preserving USD return when acquisition cost is known',()=>{
  const base={...structuredClone(data),investments:[],investmentOperations:[{id:'buy-us',kind:'compra' as const,date:'2026-10-18',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:2,amountCents:20000,feeCents:0,currency:'USD' as const,fxRateToBrl:5.5}]};
  const updated=mergeInvestmentQuotes(base,[{ticker:'AAPL',price:120,currency:'USD',fxRateToBrl:5,fetchedAt:'2026-10-19T12:00:00.000Z',marketTime:'2026-10-19'}]);
  const position=investmentPositions(updated)[0];
  expect(position).toMatchObject({currentValueBrl:120000,costValueBrl:110000,costValueNative:20000});
  expect(investmentPerformance(position)).toEqual({gainLossBrl:10000,percent:10000/110000,nativeGainLoss:4000,nativePercent:0.2});
  expect(updated.accounts).toEqual(data.accounts);
});

test('manual quote validates native price and FX and marks the saved value as manual',()=>{
  const updated=saveManualInvestmentQuote(structuredClone(data),'AAPL',125,5.2);
  expect(updated.investmentQuotes?.[0]).toMatchObject({ticker:'AAPL',price:125,currency:'USD',fxRateToBrl:5.2,source:'manual'});
  expect(investmentPositions(updated).find(item=>item.ticker==='AAPL')?.currentValueBrl).toBe(130000);
  expect(updated.investmentHistory).toBeUndefined();
  expect(()=>saveManualInvestmentQuote(data,'AAPL',125)).toThrow('cotação válida do dólar');
  expect(()=>saveManualInvestmentQuote(data,'ITUB4',0)).toThrow('maior que zero');
});

test('legacy US position reports BRL return with FX disclosure when native cost is unknown',()=>{
  const updated=mergeInvestmentQuotes(structuredClone(data),[{ticker:'AAPL',price:120,currency:'USD',fxRateToBrl:5,fetchedAt:'2026-10-19T12:00:00.000Z'}]);
  const position=investmentPositions(updated).find(item=>item.ticker==='AAPL')!;
  expect(position.currentValueBrl).toBe(120000);
  expect(investmentPerformance(position)).toEqual({gainLossBrl:20000,percent:0.2});
});

test('editing and deleting an investment operation reverses the old cash effect exactly once',()=>{
  const first=saveInvestmentOperation(structuredClone(data),{id:'buy-edit',kind:'compra',date:'2026-10-18',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:1,amountCents:10000,feeCents:100,currency:'USD',fxRateToBrl:5.5});
  expect(first.accounts.find(item=>item.id==='nomad')?.balance).toBe(14900);
  const edited=saveInvestmentOperation(first,{id:'buy-edit',kind:'compra',date:'2026-10-18',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:1,amountCents:12000,feeCents:100,currency:'USD',fxRateToBrl:5.5});
  expect(edited.accounts.find(item=>item.id==='nomad')?.balance).toBe(12900);
  expect(deleteInvestmentOperation(edited,'buy-edit').accounts.find(item=>item.id==='nomad')?.balance).toBe(25000);
  expect(investmentCashDelta({id:'sale',kind:'venda',date:'2026-10-18',broker:'RICO',accountId:'rico',ticker:'ITUB4',name:'Itaú',assetType:'Ações',quantity:1,amountCents:20000,feeCents:500,currency:'BRL',fxRateToBrl:1})).toBe(19500);
  expect(()=>saveInvestmentOperation(structuredClone(data),{kind:'compra',date:'2026-10-18',broker:'RICO',accountId:'rico',ticker:'ITUB4',name:'Itaú',assetType:'Ações',quantity:1,amountCents:10000,feeCents:0,currency:'USD',fxRateToBrl:5.5})).toThrow('moeda da conta');
  expect(()=>removeAccount({...data,accounts:data.accounts.map(item=>item.id==='nomad'?{...item,balance:0}:item)},'nomad')).toThrow('Arquive');
});

test('legacy operations are not reversed because they did not previously adjust cash',()=>{
  const legacy={...data,investmentOperations:[{id:'legacy-buy',kind:'compra' as const,date:'2026-10-18',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:1,amountCents:10000,feeCents:100,currency:'USD' as const,fxRateToBrl:5.5}]};
  expect(deleteInvestmentOperation(legacy,'legacy-buy').accounts.find(item=>item.id==='nomad')?.balance).toBe(25000);
  const edited=saveInvestmentOperation(legacy,{...legacy.investmentOperations[0],amountCents:12000});
  expect(edited.accounts.find(item=>item.id==='nomad')?.balance).toBe(12900);
  expect(edited.investmentOperations?.[0].cashApplied).toBe(true);
});

test('full app backup validates and preserves investment operations',()=>{
  const backup={format:'tuudo.app.backup',version:1,exported_at:'2026-10-20T00:00:00.000Z',tables:{tasks:[],category_budgets:[],finance_snapshot:{schema_version:1,updated_at:'2026-10-20T00:00:00.000Z',state:{...data,investmentOperations:[{id:'d-1',kind:'dividendo',date:'2026-10-18',broker:'NOMAD',accountId:'nomad',ticker:'AAPL',name:'Apple',assetType:'Stocks',quantity:0,amountCents:2000,feeCents:0,currency:'USD',fxRateToBrl:5.5,dividendType:'jcp',cashApplied:true}]}}}};
  const parsed=parseAppBackup(JSON.stringify(backup));
  expect(parsed.tables.finance_snapshot?.state.investmentOperations).toHaveLength(1);
  expect(parsed.tables.finance_snapshot?.state.investmentOperations?.[0].cashApplied).toBe(true);
  const invalid=structuredClone(backup);invalid.tables.finance_snapshot.state.investmentOperations[0].amountCents=-2000;
  expect(()=>parseAppBackup(JSON.stringify(invalid))).toThrow('valores de operações de investimento inválidos');
});

test('mobile investment screen records a dollar purchase and dividend against NOMAD',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440010';
  await page.addInitScript((id)=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  await page.setViewportSize({width:390,height:844});
  const snapshot={imported:true,balanceDate:'2026-10-17',accounts:[{id:'nomad',name:'NOMAD',currency:'USD',balance:25000}],movements:[],transfers:[],cards:[],charges:[],investments:[{id:'aapl',ticker:'AAPL',name:'Apple',type:'Stocks',quantity:2,currency:'USD',broker:'NOMAD',accountId:'nomad',currentValueBrl:110000,costValueBrl:100000,active:true}],investmentOperations:[],exchanges:[]};
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:snapshot,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Patrimônio'}).click();
  await expect(page.locator('.investment-overview')).toContainText('+10% sobre o custo estimado');
  await expect(page.locator('.investment-overview')).toContainText('US$ 250,00');
  await expect(page.locator('.investment-overview')).toContainText('Saldo integral das contas');
  await expect(page.locator('.investment-list')).toContainText('+10%');
  await expect(page.locator('.investment-highlights')).toContainText('Maior alta');
  const accounts=page.getByRole('region',{name:'Contas usadas nos investimentos'});
  const nomad=accounts.getByRole('row',{name:/NOMAD/});
  await expect(nomad.getByRole('cell').nth(0)).toHaveText('R$ 1.100,00');
  await expect(nomad.getByRole('cell').nth(1)).toHaveText('US$ 250,00');
  for(const width of [320,1280]){
    await page.setViewportSize({width,height:844});
    const layout=await accounts.getByRole('table').evaluate(table=>({
      fits:table.getBoundingClientRect().right<=table.parentElement!.getBoundingClientRect().right,
      columnEdges:[...table.querySelectorAll('td')].map(cell=>cell.getBoundingClientRect().right),
      headerEdges:[...table.querySelectorAll('thead th')].slice(1).map(cell=>cell.getBoundingClientRect().right),
    }));
    expect(layout.fits).toBe(true);
    expect(layout.columnEdges).toEqual(layout.headerEdges);
  }
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Ver histórico de AAPL · Apple'}).click();
  const history=page.getByRole('dialog',{name:'AAPL · Apple'});
  await expect(history.getByRole('heading',{name:'Posição atual por corretora'})).toBeVisible();
  await expect(history.getByRole('row',{name:/NOMAD/})).toContainText('R$ 1.000,00');
  await expect(history.getByText('Nenhuma operação registrada para este ativo.')).toBeVisible();
  await history.getByRole('button',{name:'Fechar histórico'}).click();
  await page.getByRole('button',{name:'Registrar operação'}).first().click();
  let dialog=page.getByRole('dialog');
  await dialog.getByLabel('Tipo de operação').selectOption('compra');
  await dialog.getByLabel('Ativo',{exact:true}).selectOption('AAPL');
  await dialog.getByLabel('Quantidade').fill('1');
  await dialog.getByLabel('Valor da operação').fill('50,00');
  await dialog.getByLabel('Moeda da operação').selectOption('USD');
  await dialog.getByLabel('Cotação do dólar').fill('5,50');
  await dialog.getByLabel('Conta de caixa').selectOption('nomad');
  await dialog.getByRole('button',{name:'Salvar operação'}).click();
  await expect(page.locator('.investment-list')).toContainText('3 unidades');
  await expect(nomad.getByRole('cell').nth(1)).toHaveText('US$ 200,00');
  await page.getByRole('button',{name:'Registrar operação'}).first().click();dialog=page.getByRole('dialog');
  await dialog.getByLabel('Tipo de operação').selectOption('dividendo');
  await dialog.getByLabel('Ativo',{exact:true}).selectOption('AAPL');
  await dialog.getByLabel('Tipo de rendimento').selectOption('jcp');
  await dialog.getByLabel('Valor da operação').fill('20,00');
  await dialog.getByLabel('Moeda da operação').selectOption('USD');
  await dialog.getByLabel('Cotação do dólar').fill('5,50');
  await dialog.getByLabel('Conta de caixa').selectOption('nomad');
  await dialog.getByRole('button',{name:'Salvar operação'}).click();
  await expect(page.locator('.investment-overview')).toContainText('110,00');
  await expect(nomad.getByRole('cell').nth(1)).toHaveText('US$ 220,00');
  await expect(page.locator('.investment-operations-panel .investment-operation-list')).toContainText('JCP');
  await expect(page.locator('.investment-dividend-history')).toContainText('110,00');
  await expect(page.locator('.investment-list')).toContainText('3 unidades');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Ver histórico de AAPL · Apple'}).click();
  await expect(history.getByRole('row',{name:/NOMAD/}).getByRole('cell').first()).toHaveText('3');
  await expect(history.locator('.investment-asset-history-list article')).toHaveCount(2);
  for(const width of [320,1280]){
    await page.setViewportSize({width,height:844});
    expect(await history.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  }
});

test('Nubank remains a bank account while investment purchases and dividends move its shared balance',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440099';
  await page.addInitScript((id)=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  await page.setViewportSize({width:390,height:844});
  const snapshot={imported:true,balanceDate:'2026-10-17',accounts:[{id:'nubank',name:'Nubank',currency:'BRL',balance:100000}],movements:[],transfers:[],cards:[],charges:[],investments:[],investmentOperations:[],exchanges:[]};
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:snapshot,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  await page.route('**/functions/v1/investment-quotes',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({quotes:[],unavailable:['MXRF11'],needsToken:false})}));
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Patrimônio'}).click();
  await page.getByRole('button',{name:'Registrar operação'}).first().click();
  let dialog=page.getByRole('dialog');
  await dialog.getByLabel('Código do ativo').fill('MXRF11');
  await dialog.getByLabel('Nome do ativo').fill('FII MXRF');
  await dialog.getByLabel('Quantidade').fill('10');
  await dialog.getByLabel('Valor da operação').fill('100,00');
  await dialog.getByLabel('Taxas e custos').fill('1,00');
  await expect(dialog.getByLabel('Conta de caixa').locator('option',{hasText:'Nubank'})).toHaveCount(1);
  await dialog.getByLabel('Conta de caixa').selectOption('nubank');
  await dialog.getByRole('button',{name:'Salvar operação'}).click();
  await expect(page.locator('.investment-overview')).toContainText('R$ 899,00');
  await expect(page.getByRole('row',{name:/Nubank/}).getByRole('cell').nth(1)).toHaveText('R$ 899,00');

  await page.getByRole('button',{name:'Registrar operação'}).first().click();
  dialog=page.getByRole('dialog');
  await dialog.getByLabel('Tipo de operação').selectOption('dividendo');
  await dialog.getByLabel('Código do ativo').fill('MXRF11');
  await dialog.getByLabel('Nome do ativo').fill('FII MXRF');
  await dialog.getByLabel('Tipo de rendimento').selectOption('rendimento');
  await dialog.getByLabel('Valor da operação').fill('15,00');
  await dialog.getByLabel('Conta de caixa').selectOption('nubank');
  await dialog.getByRole('button',{name:'Salvar operação'}).click();
  await expect(page.locator('.investment-overview')).toContainText('R$ 914,00');
  await expect(page.getByRole('row',{name:/Nubank/}).getByRole('cell').nth(1)).toHaveText('R$ 914,00');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Resumo e contas'}).click();
  const accountBalances=page.getByRole('region',{name:'Saldos das contas'});
  await expect(accountBalances.locator('.finance-account-grid').first()).toContainText('Nubank');
  await expect(accountBalances.locator('.investment-cash-grid')).toHaveCount(0);
});

test('investment screen refreshes stale quotes only on request and shows per-asset return',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440011';
  await page.addInitScript((id)=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  const snapshot:FinanceData={imported:true,balanceDate:'2026-10-17',accounts:[{id:'rico',name:'RICO',currency:'BRL',balance:120000}],movements:[],transfers:[],cards:[],charges:[],investments:[{id:'itub',ticker:'ITUB4',name:'Itaú Unibanco',type:'Ações',quantity:10,currency:'BRL',broker:'RICO',accountId:'rico',currentValueBrl:40000,costValueBrl:35000,active:true}],investmentOperations:[],investmentQuotes:[{ticker:'ITUB4',price:40,currency:'BRL',fetchedAt:'2026-10-17T20:00:00.000Z',marketTime:'2026-10-17T20:00:00.000Z'}],exchanges:[]};
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:snapshot,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  let quoteLookupCalled=false;
  await page.route('**/functions/v1/investment-quotes',route=>{quoteLookupCalled=true;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({quotes:[{ticker:'ITUB4',price:50,currency:'BRL',fetchedAt:new Date().toISOString(),marketTime:'2026-10-17T20:00:00.000Z'}],unavailable:[],needsToken:false})});});
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Patrimônio'}).click();
  await expect(page.getByRole('link',{name:/Investimentos em Foco/})).toHaveAttribute('href','/podcast');
  await expect(page.getByRole('button',{name:'Atualizar cotações'})).toBeEnabled();
  await expect(page.locator('.investment-list')).toContainText('Cotação de 17/10/2026 · desatualizada');
  await expect(page.locator('.investment-quote-controls')).not.toContainText('1 ativo atualizado');
  expect(quoteLookupCalled).toBe(false);
  await page.getByRole('button',{name:'Atualizar cotações'}).click();
  await expect(page.locator('.investment-quote-controls')).toContainText('1 ativo atualizado');
  await expect(page.locator('.investment-history-panel')).toContainText('Histórico iniciado');
  expect(quoteLookupCalled).toBe(true);
  await expect(page.locator('.investment-list')).toContainText('R$ 500,00');
  await expect(page.locator('.investment-list')).toContainText('+R$ 150,00');
  await expect(page.locator('.investment-list')).toContainText('+42,86%');
  await expect(page.locator('.investment-quote-controls')).toContainText('1 ativo atualizado');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('investment screen refreshes NOMAD quotes in USD and shows conversion rate',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440012';
  await page.addInitScript((id)=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  const snapshot={imported:true,balanceDate:'2026-10-17',accounts:[{id:'nomad',name:'NOMAD',currency:'USD',balance:25000}],movements:[],transfers:[],cards:[],charges:[],investments:[{id:'aapl',ticker:'AAPL',name:'Apple',type:'Stocks',quantity:2,currency:'USD',broker:'NOMAD',accountId:'nomad',currentValueBrl:110000,costValueBrl:100000,active:true}],investmentOperations:[],exchanges:[]};
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:snapshot,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  let requestedSymbols:unknown;
  await page.route('**/functions/v1/investment-quotes',route=>{requestedSymbols=route.request().postDataJSON().symbols;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({quotes:[{ticker:'AAPL',price:120,currency:'USD',fxRateToBrl:5,fetchedAt:new Date().toISOString(),marketTime:'2026-10-19'}],unavailable:[],needsToken:false,needsAlphaVantageToken:false})});});
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Patrimônio'}).click();
  await expect(page.locator('.investment-quote-controls')).not.toContainText('1 ativo atualizado');
  expect(requestedSymbols).toBeUndefined();
  await page.getByRole('button',{name:'Atualizar cotações'}).click();
  await expect(page.locator('.investment-quote-controls')).toContainText('1 ativo atualizado');
  expect(requestedSymbols).toEqual(['AAPL']);
  await expect(page.locator('.investment-list')).toContainText('R$ 1.200,00');
  await expect(page.locator('.investment-list')).toContainText('US$ 120,00');
  await expect(page.locator('.investment-list')).toContainText('USD/BRL 5,00');
  await expect(page.locator('.investment-list')).toContainText('+20% em R$ · inclui câmbio');
  await expect(page.locator('.investment-list')).toContainText('em 19/10/2026');
  await page.getByRole('button', { name: 'Imposto de Renda', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Imposto de Renda', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pendências de conferência' })).toBeVisible();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.locator('.investment-tax').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  for (const [label, extension] of [['Exportar planilha CSV', 'csv'], ['Exportar PDF', 'pdf']]) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: label }).click(),
    ]);
    expect(await download.failure()).toBeNull();
    expect(download.suggestedFilename()).toMatch(new RegExp('tuudo-imposto-de-renda-\\d{4}\\.' + extension + '$'));
  }
  await page.getByRole('button', { name: 'Voltar à carteira' }).click();
  await expect(page.locator('.investment-list')).toContainText('R$ 1.200,00');
});

test('asset quote can be retried individually and entered manually when unavailable',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440013';
  await page.addInitScript((id)=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  const snapshot={imported:true,balanceDate:'2026-10-17',accounts:[{id:'nomad',name:'NOMAD',currency:'USD',balance:25000}],movements:[],transfers:[],cards:[],charges:[],investments:[{id:'aapl',ticker:'AAPL',name:'Apple',type:'Stocks',quantity:2,currency:'USD',broker:'NOMAD',accountId:'nomad',currentValueBrl:110000,costValueBrl:100000,active:true}],investmentOperations:[],exchanges:[]};
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:snapshot,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  let requested:unknown[]=[];
  await page.route('**/functions/v1/investment-quotes',route=>{requested=route.request().postDataJSON().symbols;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({quotes:[],unavailable:['AAPL']})});});
  await page.setViewportSize({width:390,height:844});await page.goto('/financas');await page.locator('.finance-mobile-menu summary').click();await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Patrimônio'}).click();
  await page.getByRole('button',{name:'Atualizar cotação'}).click();await expect(page.locator('.investment-list')).toContainText('Sem cotação automática para AAPL');expect(requested).toEqual(['AAPL']);
  await page.getByRole('button',{name:'Informar ou editar cotação de AAPL'}).click();const dialog=page.getByRole('dialog');await dialog.getByLabel('Cotação manual',{exact:true}).fill('125,00');await dialog.getByLabel('Cotação manual do dólar').fill('5,20');await dialog.getByRole('button',{name:'Salvar cotação'}).click();
  await expect(page.locator('.investment-list')).toContainText('US$ 125,00');await expect(page.locator('.investment-list')).toContainText('informada manualmente');await expect(page.locator('.investment-list')).toContainText('R$ 1.300,00');
});

test('grouped positions retain the newest available ticker quote when a leg has none',async({page})=>{
  const userId='550e8400-e29b-41d4-a716-446655440019';
  await page.addInitScript((id)=>localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  const fetchedAt=new Date(Date.now()-48*60*60*1000).toISOString();
  const snapshot:FinanceData={imported:true,balanceDate:'2026-10-17',accounts:[{id:'rico',name:'RICO',currency:'BRL',balance:0},{id:'nomad',name:'NOMAD',currency:'USD',balance:0}],movements:[],transfers:[],cards:[],charges:[],investments:[{id:'itub-brl',ticker:'ITUB4',name:'Itaú Unibanco',type:'Ações',quantity:10,currency:'BRL',broker:'RICO',accountId:'rico',currentValueBrl:40000,costValueBrl:35000,active:true},{id:'itub-usd',ticker:'ITUB4',name:'Itaú Unibanco',type:'Ações',quantity:2,currency:'USD',broker:'NOMAD',accountId:'nomad',currentValueBrl:8000,costValueBrl:7000,active:true}],investmentOperations:[],investmentQuotes:[{ticker:'ITUB4',price:40,currency:'USD',fxRateToBrl:5,fetchedAt,marketTime:fetchedAt}],exchanges:[]};
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state:snapshot,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button',{name:'Patrimônio'}).click();
  await expect(page.locator('.investment-list')).toContainText('Diversas corretoras');
  await expect(page.locator('.investment-list')).toContainText('Cotação de');
  await expect(page.locator('.investment-list')).toContainText('desatualizada');
});
