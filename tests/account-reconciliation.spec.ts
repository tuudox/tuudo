import {test,expect} from '@playwright/test';
import {parseFinanceBackup} from '../src/features/finance/finance-data';
import {parseStatementBalance,saveAccountReconciliation} from '../src/features/finance/reconciliation-actions';

const fixture={metadata:{gerado_em:'2026-10-18T12:00:00Z'},dados:{
  accounts:[{id:'checking',nome:'Conta teste',currency:'BRL',saldo_atual:100}],
  categories:[],
  transactions:[],
}};

test('account reconciliation stores a comparison without changing the account balance',()=>{
  const data=parseFinanceBackup(JSON.stringify(fixture));
  expect(parseStatementBalance('1.234,56')).toBe(123456);
  expect(parseStatementBalance('0,00')).toBe(0);
  expect(()=>parseStatementBalance('12x,00')).toThrow('usando vírgula');
  const next=saveAccountReconciliation(data,{id:'rec-1',accountId:'checking',date:'2026-10-18',statementBalanceCents:12050,note:'Extrato conferido',recordedAt:'2026-10-18T13:00:00.000Z'});
  expect(next.accounts[0].balance).toBe(10000);
  expect(next.accountReconciliations).toEqual([{id:'rec-1',accountId:'checking',date:'2026-10-18',appBalanceCents:10000,statementBalanceCents:12050,note:'Extrato conferido',recordedAt:'2026-10-18T13:00:00.000Z'}]);
  expect(()=>saveAccountReconciliation(data,{id:'rec-2',accountId:'missing',date:'2026-10-18',statementBalanceCents:12050,note:''})).toThrow('conta ativa');
  expect(()=>saveAccountReconciliation(data,{id:'rec-3',accountId:'checking',date:'2026-02-30',statementBalanceCents:12050,note:''})).toThrow('data válida');
});

test('open account reconciliation from More on mobile',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.getByRole('link',{name:'Mais',exact:true}).click();
  await page.getByRole('link',{name:/Conciliação financeira/}).click();
  await expect(page.getByRole('heading',{name:'Conciliação de contas'})).toBeVisible();
  await expect(page.getByText('Cadastre uma conta em Cadastros para começar a conferir saldos.')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
