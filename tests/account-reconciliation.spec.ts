import {test,expect} from '@playwright/test';
import {parseFinanceBackup} from '../src/features/finance/finance-data';
import {importStatement,importUnmatchedStatementLines,linkStatementLine,parseStatementBalance,parseStatementCsv,parseStatementPdfText,removeStatementImport,saveAccountReconciliation,statementCandidates,unlinkStatementLine} from '../src/features/finance/reconciliation-actions';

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

test('CSV import matches exact posted entries and lets the user review unmatched items',()=>{
  const data=parseFinanceBackup(JSON.stringify({...fixture,dados:{...fixture.dados,transactions:[
    {id:'market',account_id:'checking',category_id:null,type:'despesa',status:'pago',date:'2026-10-18',amount:52.25,description:'Mercado'},
    {id:'salary',account_id:'checking',category_id:null,type:'receita',status:'pago',date:'2026-10-17',amount:1000,description:'Salário'},
  ]}}));
  const raw='Data;Descrição;Valor;Tipo\n18/10/2026;Mercado;52,25;D\n18/10/2026;Tarifa bancária;2,50;D\n';
  const rows=parseStatementCsv(raw);
  expect(rows.map(row=>row.signedCents)).toEqual([-5225,-250]);
  const next=importStatement(data,{accountId:'checking',sourceName:'outubro.csv',raw,lines:rows,id:'batch-1',rowIds:['line-1','line-2'],importedAt:'2026-10-18T13:00:00.000Z'});
  expect(next.statementImports?.[0].rows[0].matchedMovementId).toBe('market');
  expect(next.statementImports?.[0].rows[1].matchedMovementId).toBeUndefined();
  expect(statementCandidates(next,'checking',next.statementImports![0].rows[1]).map(candidate=>candidate.id)).toEqual(['salary']);
  expect(()=>importStatement(next,{accountId:'checking',sourceName:'outubro.csv',raw,lines:rows,id:'batch-2',rowIds:['line-3','line-4']})).toThrow('já foi importado');
  const linked=linkStatementLine(next,'batch-1','line-2',statementCandidates(next,'checking',next.statementImports![0].rows[1])[0]);
  expect(linked.statementImports?.[0].rows[1].matchedMovementId).toBe('salary');
  expect(linked.accounts[0].balance).toBe(data.accounts[0].balance);
  const unlinked=unlinkStatementLine(linked,'batch-1','line-2');
  expect(unlinked.statementImports?.[0].rows[1].matchedMovementId).toBeUndefined();
  expect(removeStatementImport(unlinked,'batch-1').statementImports).toEqual([]);
});

test('CSV parser accepts separate debit and credit columns and reports malformed rows',()=>{
  expect(parseStatementCsv('Data,Descrição,Débito,Crédito\n2026-10-18,Compra,12.50,\n2026-10-18,Reembolso,,5.00').map(row=>row.signedCents)).toEqual([-1250,500]);
  expect(()=>parseStatementCsv('Data;Descrição;Valor\n32/13/2026;Compra;3,00')).toThrow('Linha 2');
});

test('statement parsers ignore daily balance rows and keep transaction rows',()=>{
  const csv=parseStatementCsv('Data;Descrição;Valor\n01/12/2026;PIX recebido;253,94\n01/12/2026;SALDO DO DIA;15,48');
  expect(csv).toEqual([{date:'2026-12-01',description:'PIX recebido',signedCents:25394}]);
  const pdf=parseStatementPdfText('01/12/2026 PIX TRANSF Marcio 253,94\n01/12/2026 SALDO DO DIA 15,48');
  expect(pdf).toEqual([{date:'2026-12-01',description:'PIX TRANSF Marcio',signedCents:25394}]);
});

test('legacy daily balance rows are not imported as account movements',()=>{
  const data=parseFinanceBackup(JSON.stringify(fixture));
  data.statementImports=[{id:'batch',accountId:'checking',sourceName:'extrato.pdf',fingerprint:'12345678',importedAt:'2026-12-01T00:00:00.000Z',startDate:'2026-12-01',endDate:'2026-12-01',rows:[{id:'balance',date:'2026-12-01',description:'SALDO DO DIA',signedCents:1548}]}];
  const result=importUnmatchedStatementLines(data,'batch',{});
  expect(result.imported).toBe(0);
  expect(result.data.movements).toEqual([]);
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
