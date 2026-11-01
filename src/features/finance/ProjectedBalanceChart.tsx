import { useMemo } from 'react';
import { money, projectBalance, type FinanceData } from './finance-data';

type Props = { data: FinanceData; month: string; currency: string; accountIds: Set<string> };
type Point = { month: string; income: number; expense: number; projected: number };

function shiftMonth(month: string, delta: number) {
  const date = new Date(`${month}-15T12:00:00`);
  date.setMonth(date.getMonth() + delta);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
function monthName(month: string, year = false) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', ...(year ? { year: '2-digit' as const } : {}) })
    .format(new Date(`${month}-15T12:00:00`)).replace('.', '');
}
function compactMoney(value: number, currency: string) {
  if (value === 0) return money(value, currency);
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(value / 100);
}

function buildSeries(data: FinanceData, month: string, accountIds: Set<string>): Point[] {
  const result: Point[] = [];
  let previousCardPayable = 0;
  for (let index = 0; index < 6; index += 1) {
    const currentMonth = shiftMonth(month, index);
    const projection = projectBalance(data, currentMonth, accountIds);
    if (!projection) return [];
    const movements = data.movements.filter(item => accountIds.has(item.accountId) && item.status === 'pendente' &&
      (index === 0 ? item.date.slice(0, 7) <= currentMonth : item.date.slice(0, 7) === currentMonth));
    const income = movements.filter(item => item.type === 'receita').reduce((sum, item) => sum + item.cents, 0);
    const movementExpenses = movements.filter(item => item.type === 'despesa').reduce((sum, item) => sum + item.cents, 0);
    // Projected invoice debt is cumulative; its month-to-month increase is the
    // new card expense, net of linked payment movements already in the ledger.
    const newCardExpenses = projection.cardPayable - previousCardPayable;
    const expense = Math.max(0, movementExpenses + newCardExpenses);
    result.push({ month: currentMonth, income, expense, projected: projection.projected });
    previousCardPayable = projection.cardPayable;
  }
  return result;
}

export function ProjectedBalanceChart({ data, month, currency, accountIds }: Props) {
  const points = useMemo(() => buildSeries(data, month, accountIds), [data, month, accountIds]);
  if (!points.length) return null;

  const maxFlow = Math.max(1, ...points.flatMap(point => [point.income, point.expense]));
  const values = points.map(point => point.projected);
  const minBalance = Math.min(0, ...values);
  const maxBalance = Math.max(0, ...values);
  const balanceRange = Math.max(1, maxBalance - minBalance);
  const centers = points.map((_, index) => 58 + index * 108);
  const balanceY = (value: number) => 239 - ((value - minBalance) / balanceRange) * 42;
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${centers[index]} ${balanceY(point.projected)}`).join(' ');

  return <section className="projection-chart panel" aria-labelledby="projection-chart-title">
    <div className="projection-chart-heading">
      <div><span className="eyebrow">PRÓXIMOS 6 MESES</span><h3 id="projection-chart-title">Receitas, despesas e saldo</h3>
        <p>Entradas e saídas previstas em cada mês; a linha mostra o saldo estimado ao fim do mês. Pendências atrasadas entram no primeiro mês.</p></div>
    </div>
    <div className="projection-chart-legend" aria-label="Legenda do gráfico">
      <span><i className="income"/>Receitas</span><span><i className="expense"/>Despesas</span><span><i className="balance"/>Saldo projetado</span>
    </div>
    <div className="projection-chart-plot">
      <svg viewBox="0 0 660 282" role="img" aria-labelledby="projection-chart-title projection-chart-description">
        <desc id="projection-chart-description">Barras de receitas e despesas previstas nos próximos seis meses e linha do saldo projetado para cada fim de mês. Consulte a tabela para os valores.</desc>
        <line className="projection-chart-axis" x1="20" y1="160" x2="640" y2="160"/>
        {points.map((point, index) => {
          const x = centers[index];
          const incomeHeight = point.income / maxFlow * 104;
          const expenseHeight = point.expense / maxFlow * 104;
          return <g key={point.month}>
            <rect className="projection-chart-income" x={x - 19} y={160 - incomeHeight} width="17" height={Math.max(1, incomeHeight)} rx="4"><title>{monthName(point.month, true)} · receitas previstas: {money(point.income, currency)}</title></rect>
            <rect className="projection-chart-expense" x={x + 3} y={160 - expenseHeight} width="17" height={Math.max(1, expenseHeight)} rx="4"><title>{monthName(point.month, true)} · despesas previstas: {money(point.expense, currency)}</title></rect>
            <text className="projection-chart-month" x={x} y="178" textAnchor="middle">{monthName(point.month)}</text>
          </g>;
        })}
        <line className="projection-chart-balance-guide" x1="20" y1="216" x2="640" y2="216"/>
        <path className="projection-chart-line" d={line}/>
        {points.map((point, index) => <g key={point.month}><circle className="projection-chart-point" cx={centers[index]} cy={balanceY(point.projected)} r="5"><title>{monthName(point.month, true)} · saldo projetado: {money(point.projected, currency)}</title></circle><text className="projection-chart-balance-label" x={centers[index]} y={balanceY(point.projected)-9} textAnchor="middle">{compactMoney(point.projected,currency)}</text></g>)}
      </svg>
    </div>
    <details className="projection-chart-values"><summary>Ver valores mês a mês</summary><div className="projection-chart-table-wrap"><table><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Saldo projetado</th></tr></thead><tbody>{points.map(point=><tr key={point.month}><th scope="row">{monthName(point.month,true)}</th><td className="projection-value-income">{money(point.income,currency)}</td><td className="projection-value-expense">{money(point.expense,currency)}</td><td className={point.projected<0?'projection-value-expense':'projection-value-balance'}>{money(point.projected,currency)}</td></tr>)}</tbody></table></div></details>
    <p className="projection-chart-note">O saldo começa nos saldos cadastrados e considera pendências e faturas associadas às contas selecionadas. Transferências entram no saldo, mas não são classificadas como receita ou despesa.</p>
  </section>;
}
