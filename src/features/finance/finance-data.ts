export type Account = { id: string; name: string; currency: string; balance: number; archived?:boolean };
export type Movement = { id: string; accountId: string; category: string; title: string; date: string; cents: number; type: 'receita' | 'despesa'; status: 'pago' | 'pendente'; recordedAt?:string };
export type Card = { id: string; name: string; bank: string; limit: number; closingDay: number; dueDay: number; active: boolean; defaultAccountId?:string };
export type CardCharge = { id: string; cardId: string; title: string; category: string; date: string; month: string; installment: number; installments: number; cents: number; status: 'aberta' | 'paga'; purchaseId?:string; recurringId?:string; occurrenceMonth?:string; refundOf?:string; recordedAt?:string };
export type CardRecurring = {id:string;cardId:string;title:string;category:string;cents:number;startMonth:string;startDate:string;endMonth?:string;skippedMonths:string[];recordedAt?:string};
export type Investment = {id:string;ticker:string;name:string;type:string;quantity:number;currency:string;broker:string;accountId?:string;currentValueBrl:number;costValueBrl:number;active:boolean};
export type Exchange = {id:string;date:string;fromCurrency:string;toCurrency:string;sourceCents:number;targetCents:number;rate:number;description:string};
export type Transfer = {id:string; fromId:string; toId:string; date:string; title:string; cents:number; status:'pago'|'pendente'};
export type InvoiceLink = {cardId:string;month:string;accountId:string;movementIds:string[];adjustments?:{id:string;cents:number;reason:string;recordedAt:string}[]};
export type FinanceData = { accounts: Account[]; movements: Movement[]; transfers:Transfer[]; cards: Card[]; charges: CardCharge[]; imported: boolean; balanceDate: string | null; edited?:boolean; cardRecurring?:CardRecurring[]; invoiceLinks?:InvoiceLink[]; investments?:Investment[]; exchanges?:Exchange[] };
type Row = Record<string, unknown>;
const object = (v: unknown): Row => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Estrutura do backup inválida.');
  return v as Row;
};
const label = (v: unknown) => typeof v === 'string' && v.length <= 2000 ? v : '';
const id = (v: unknown) => { const s = label(v); if (!s) throw new Error('Há registros sem identificação.'); return s; };
const cents = (v: unknown) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isSafeInteger(Math.round(v * 100))) throw new Error('Há valores monetários inválidos.');
  return Math.round(v * 100);
};
function rows(v: unknown): Row[] {
  if (!Array.isArray(v) || v.length > 50000) throw new Error('O arquivo não contém as tabelas esperadas.');
  const result = v.map(object);
  if (new Set(result.map(r => id(r.id))).size !== result.length) throw new Error('Há identificadores duplicados no backup.');
  return result;
}
export function parseFinanceBackup(text: string): FinanceData {
  const root = object(JSON.parse(text));
  const data = object(root.dados);
  const accounts = rows(data.accounts).map(r => {
    if (r.currency !== 'BRL' && r.currency !== 'USD') throw new Error('Moeda de conta não reconhecida.');
    return { id: id(r.id), name: label(r.nome) || 'Conta sem nome', currency: r.currency, balance: cents(r.saldo_atual) };
  });
  const categories = new Map(rows(data.categories).map(r => [id(r.id), label(r.nome)]));
  const accountIds = new Set(accounts.map(a => a.id));
  const movements = rows(data.transactions).map(r => {
    const accountId = id(r.account_id);
    if (!accountIds.has(accountId)) throw new Error('Há movimentações vinculadas a contas ausentes.');
    if (r.type !== 'receita' && r.type !== 'despesa') throw new Error('Tipo de movimentação não reconhecido.');
    if (r.status !== 'pago' && r.status !== 'pendente') throw new Error('Situação de movimentação não reconhecida.');
    const date = label(r.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + 'T12:00:00Z').toISOString().slice(0, 10) !== date) throw new Error('Há datas inválidas.');
    if (r.category_id && !categories.has(id(r.category_id))) throw new Error('Há categorias ausentes.');
    const amount = cents(r.amount);
    if (amount < 0) throw new Error('Há valores negativos que precisam de revisão antes da importação.');
    return { id: id(r.id), accountId, category: categories.get(label(r.category_id)) || 'Sem categoria', title: label(r.description) || 'Sem descrição', date, cents: amount, type: r.type, status: r.status,recordedAt:label(r.updated_at)||label(r.created_at)||undefined } as Movement;
  });
  const generated = root.metadata ? label(object(root.metadata).gerado_em) : '';
  const balanceDate = generated && /^\d{4}-\d{2}-\d{2}/.test(generated) && Number.isFinite(Date.parse(generated)) ? generated.slice(0, 10) : null;
  const day = (v: unknown) => { if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 31) throw new Error('Dia de fechamento ou vencimento inválido.'); return v; };
  const cards = rows(data.credit_cards ?? []).map(r => ({ id: id(r.id), name: label(r.nome) || 'Cartão sem nome', bank: label(r.banco), limit: cents(r.limite), closingDay: day(r.fechamento_dia), dueDay: day(r.vencimento_dia), active: r.ativo !== false }));
  const cardIds = new Set(cards.map(c => c.id));
  const charges = rows(data.card_transactions ?? []).map(r => {
    const cardId = id(r.card_id);
    if (!cardIds.has(cardId)) throw new Error('Há compras vinculadas a cartões ausentes.');
    const date = label(r.data_compra).slice(0, 10);
    const month = label(r.fatura_referencia);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + 'T12:00:00Z').toISOString().slice(0, 10) !== date) throw new Error('Há datas de cartão inválidas.');
    if (r.status !== 'aberta' && r.status !== 'paga') throw new Error('Situação de cartão não reconhecida.');
    if (typeof r.parcelas !== 'number' || !Number.isInteger(r.parcelas) || r.parcelas < 1 || typeof r.parcela_atual !== 'number' || !Number.isInteger(r.parcela_atual) || r.parcela_atual < 1 || r.parcela_atual > r.parcelas) throw new Error('Há parcelas com numeração inválida.');
    if (r.category_id && !categories.has(id(r.category_id))) throw new Error('Há categorias de cartão ausentes.');
    return { id: id(r.id), cardId, title: label(r.descricao) || 'Compra sem descrição', category: categories.get(label(r.category_id)) || 'Sem categoria', date, month, installment: r.parcela_atual, installments: r.parcelas, cents: cents(r.valor_parcela), status: r.status, purchaseId:label(r.purchase_group_id)||undefined,recordedAt:label(r.created_at)||undefined } as CardCharge;
  });
  const transfers=rows(data.account_transfers ?? []).map(r=>{
    const fromId=id(r.from_account_id), toId=id(r.to_account_id), date=label(r.date);
    if (!accountIds.has(fromId)||!accountIds.has(toId)||fromId===toId) throw new Error('Há transferências com contas inválidas.');
    if(accounts.find(a=>a.id===fromId)?.currency!==accounts.find(a=>a.id===toId)?.currency) throw new Error('Transferências entre moedas precisam ser tratadas como câmbio.');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date) throw new Error('Há datas de transferência inválidas.');
    return {id:id(r.id),fromId,toId,date,title:label(r.description)||'Transferência',cents:cents(r.amount),status:'pago' as const};
  });
  const normalizeName = (value: string) => value.toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '');
  const investments = rows(data.investments ?? []).map(r => { const broker = label(r.corretora)||'Sem corretora'; const brokerKey = normalizeName(broker); const accountId = accounts.find(a => { const accountKey = normalizeName(a.name); return accountKey === brokerKey || accountKey.includes(brokerKey) || brokerKey.includes(accountKey); })?.id; return { id:id(r.id), ticker:label(r.ticker)||'—', name:label(r.nome)||label(r.ticker)||'Investimento', type:label(r.tipo)||'Outros', quantity:typeof r.quantidade==='number'&&Number.isFinite(r.quantidade)?r.quantidade:0, currency:r.moeda==='USD'?'USD':'BRL', broker, accountId, currentValueBrl:cents(r.valor_atual_brl ?? 0), costValueBrl:cents(r.valor_aplicado_brl ?? ((typeof r.quantidade==='number'?r.quantidade:0)*(typeof r.preco_medio==='number'?r.preco_medio:0)*(r.moeda==='USD'&&typeof r.exchange_rate==='number'?r.exchange_rate:1))), active:r.ativo!==false }; });
  const exchanges = rows(data.exchange_transactions ?? []).map(r => { const date=label(r.date); if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Há datas de câmbio inválidas.'); return { id:id(r.id), date, fromCurrency:label(r.from_currency)||'BRL', toCurrency:label(r.to_currency)||'USD', sourceCents:cents(r.source_amount), targetCents:cents(r.target_amount), rate:typeof r.exchange_rate==='number'&&Number.isFinite(r.exchange_rate)?r.exchange_rate:0, description:label(r.description)||'Conversão de moeda' }; });
  return { accounts, movements, transfers, cards, charges, imported: true, balanceDate, investments, exchanges };
}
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
export const money = (value: number, currency = 'BRL') => new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value / 100);
export function monthTotals(movements: Movement[]) {
  const sum = (type: Movement['type'], status: Movement['status']) => movements.filter(m => m.type === type && m.status === status).reduce((n, m) => n + m.cents, 0);
  return { income: sum('receita', 'pago'), expense: sum('despesa', 'pago'), payable: sum('despesa', 'pendente'), receivable: sum('receita', 'pendente') };
}
export function projectBalance(data: FinanceData, month: string, accountIds: Set<string>) {
  if (!data.balanceDate || month < data.balanceDate.slice(0, 7)) return null;
  const balance = data.accounts.filter(a => accountIds.has(a.id)).reduce((sum, a) => sum + a.balance, 0);
  const pending = data.movements.filter(m => accountIds.has(m.accountId) && m.status === 'pendente' && m.date.slice(0, 7) <= month);
  const totals = monthTotals(pending);
  const transfers=data.transfers.filter(t=>t.status==='pendente'&&t.date.slice(0,7)<=month);
  const transferIn=transfers.filter(t=>accountIds.has(t.toId)).reduce((n,t)=>n+t.cents,0);
  const transferOut=transfers.filter(t=>accountIds.has(t.fromId)).reduce((n,t)=>n+t.cents,0);
  let cardPayable=0,unassignedInvoices=0;
  for(const card of data.cards) for(const invoiceMonth of new Set(data.charges.filter(c=>c.cardId===card.id&&c.month<=month).map(c=>c.month))){
    const remaining=invoiceOutstanding(data,card.id,invoiceMonth);
    if(!remaining)continue;
    const link=data.invoiceLinks?.find(l=>l.cardId===card.id&&l.month===invoiceMonth);
    const paymentAccount=link?.accountId||card.defaultAccountId;
    if(!paymentAccount){unassignedInvoices++;continue;}
    if(!accountIds.has(paymentAccount))continue;
    const alreadyPending=data.movements.filter(m=>link?.movementIds.includes(m.id)&&m.status==='pendente'&&m.date.slice(0,7)<=month).reduce((n,m)=>n+m.cents,0);
    cardPayable+=Math.max(0,remaining-alreadyPending);
  }
  return { balance, receivable: totals.receivable, payable: totals.payable, transferIn, transferOut, cardPayable,unassignedInvoices, projected: balance + totals.receivable - totals.payable + transferIn - transferOut-cardPayable };
}
export function invoiceOutstanding(data:FinanceData,cardId:string,month:string){
  const open=data.charges.filter(c=>c.cardId===cardId&&c.month===month&&c.status==='aberta').reduce((n,c)=>n+c.cents,0);
  const link=data.invoiceLinks?.find(l=>l.cardId===cardId&&l.month===month);
  const paid=data.movements.filter(m=>link?.movementIds.includes(m.id)&&m.status==='pago').reduce((n,m)=>n+m.cents,0);
  const adjustment=(link?.adjustments||[]).reduce((n,a)=>n+a.cents,0);
  return Math.max(0,open+adjustment-paid);
}
export function invoiceTotals(charges: CardCharge[]) {
  return charges.reduce((t, c) => ({ total: t.total + c.cents, open: t.open + (c.status === 'aberta' ? c.cents : 0), paid: t.paid + (c.status === 'paga' ? c.cents : 0) }), { total: 0, open: 0, paid: 0 });
}
