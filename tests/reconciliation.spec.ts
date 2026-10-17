import {test,expect} from '@playwright/test';
import {demoFinance,projectBalance,invoiceOutstanding} from '../src/features/finance/finance-data';
import {saveEntry} from '../src/features/finance/entry-actions';

test('invoice projection avoids duplicate pending and paid debits; refunds reduce outstanding',()=>{
  let data=structuredClone(demoFinance);
  const ids=new Set(['a']);
  expect(projectBalance(data,'2026-10',ids)?.unassignedInvoices).toBe(1);
  data.invoiceLinks=[{cardId:'card-a',month:'2026-10',accountId:'a',movementIds:[]}];
  const before=projectBalance(data,'2026-10',ids)!.projected;
  expect(projectBalance(data,'2026-10',ids)?.cardPayable).toBe(77640);
  data=saveEntry(data,{id:'payment',type:'despesa',accountId:'a',toId:'',title:'Pagamento parcial',category:'Fatura',cents:10000,date:'2026-10-28',status:'pendente'});
  data.invoiceLinks![0].movementIds=['payment'];
  expect(projectBalance(data,'2026-10',ids)?.projected).toBe(before);
  expect(()=>saveEntry(data,{id:'payment',type:'receita',accountId:'a',toId:'',title:'Alterado',category:'',cents:10000,date:'2026-10-28',status:'pago'})).toThrow('Desvincule');
  data.invoiceLinks![0].movementIds=[];
  data=saveEntry(data,{id:'payment',type:'despesa',accountId:'a',toId:'',title:'Pagamento parcial',category:'Fatura',cents:10000,date:'2026-10-28',status:'pago'});
  data.invoiceLinks![0].movementIds=['payment'];
  expect(invoiceOutstanding(data,'card-a','2026-10')).toBe(67640);
  expect(projectBalance(data,'2026-10',ids)?.projected).toBe(before);
  data.charges.push({...data.charges[0],id:'refund',cents:-5000,refundOf:'cc1'});
  expect(projectBalance(data,'2026-10',ids)?.projected).toBe(before+5000);
  expect(projectBalance(data,'2026-10',new Set(['b']))?.cardPayable).toBe(0);
});

test('reconcile a card, record partial payment and verify balance and mobile layout',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.getByRole('button',{name:'Cartões e faturas',exact:true}).click();
  await page.getByRole('button',{name:'Ver fatura de Cartão do dia a dia',exact:true}).click();
  await page.getByRole('button',{name:'Pagar fatura',exact:true}).click();
  await page.getByLabel('Conta de pagamento',{exact:true}).selectOption('a');
  await page.getByLabel('Forma de pagamento',{exact:true}).selectOption('partial');
  await page.getByLabel('Valor do pagamento',{exact:true}).fill('10000');
  await page.getByLabel('Situação do pagamento',{exact:true}).selectOption('pago');
  await page.getByRole('button',{name:'Confirmar pagamento',exact:true}).click();
  await expect(page.getByText('Saldo em aberto:',{exact:false})).toContainText('676,40');
  await page.getByText('Conferir pagamentos, conta desta fatura e ajustes',{exact:true}).click();
  await expect(page.getByText('Pagamentos vinculados',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Resumo e contas',exact:true}).click();
  await expect(page.locator('.finance-account-grid article').first()).toContainText('8.320,50');
  await expect(page.locator('.finance-projection strong')).toHaveText(/19.264,20/);
});
