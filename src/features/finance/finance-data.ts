export type Account = { id: string; name: string; currency: string; balance: number };
export type Movement = { id: string; accountId: string; category: string; title: string; date: string; cents: number; type: 'receita' | 'despesa'; status: 'pago' | 'pendente' };
export type FinanceData = { accounts: Account[]; movements: Movement[]; imported: boolean; balanceDate: string | null };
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
    return { id: id(r.id), accountId, category: categories.get(label(r.category_id)) || 'Sem categoria', title: label(r.description) || 'Sem descrição', date, cents: amount, type: r.type, status: r.status } as Movement;
  });
  const generated = root.metadata ? label(object(root.metadata).gerado_em) : '';
  const balanceDate = generated && /^\d{4}-\d{2}-\d{2}/.test(generated) && Number.isFinite(Date.parse(generated)) ? generated.slice(0, 10) : null;
  return { accounts, movements, imported: true, balanceDate };
}
export const demoFinance: FinanceData = {
  imported: false,
  balanceDate: '2026-10-17',
  accounts: [{ id: 'a', name: 'Conta do dia a dia', currency: 'BRL', balance: 842050 }, { id: 'b', name: 'Reserva', currency: 'BRL', balance: 1200000 }],
  movements: [
    { id: '1', accountId: 'a', category: 'Trabalho', title: 'Salário', date: '2026-10-05', cents: 650000, type: 'receita', status: 'pago' },
    { id: '2', accountId: 'a', category: 'Moradia', title: 'Aluguel', date: '2026-10-08', cents: 180000, type: 'despesa', status: 'pago' },
    { id: '3', accountId: 'a', category: 'Alimentação', title: 'Supermercado', date: '2026-10-16', cents: 18690, type: 'despesa', status: 'pago' },
    { id: '4', accountId: 'a', category: 'Serviços', title: 'Internet', date: '2026-10-22', cents: 12990, type: 'despesa', status: 'pendente' },
    { id: '5', accountId: 'a', category: 'Saúde', title: 'Consulta', date: '2026-10-28', cents: 25000, type: 'despesa', status: 'pendente' },
  ],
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
  return { balance, receivable: totals.receivable, payable: totals.payable, projected: balance + totals.receivable - totals.payable };
}

