import { useMemo, useState } from 'react';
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
  const [selectedMonth, setSelectedMonth] = useState(0);
  if (!points.length) return null;

  const selected = points[Math.min(selectedMonth, points.length - 1)];
  const maxFlow = Math.max(1, ...points.flatMap(point => [point.income, point.expense]));
  const values = points.map(point => point.projected);
  const minBalance = Math.min(0, ...values);
  const maxBalance = Math.max(0, ...values);
  const balanceRange = Math.max(1, maxBalance - minBalance);
  const centers = points.map((_, index) => 30 + index * 60);
  const balanceY = (value: number) => 224 - ((value - minBalance) / balanceRange) * 43;
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${centers[index]} ${balanceY(point.projected)}`).join(' ');
  const area = `${line} L ${centers.at(-1)} 231 L ${centers[0]} 231 Z`;

  return <section className="projection-chart panel" aria-labelledby="projection-chart-title">
    <div className="projection-chart-heading">
      <div><span className="eyebrow">PRÓXIMOS 6 MESES</span><h3 id="projection-chart-title">Movimento previsto</h3></div>
    </div>
    <div className="projection-chart-selected" aria-live="polite">
      <div className="projection-chart-balance-summary"><span>Saldo projetado · {monthName(selected.month, true)}</span><strong className={selected.projected < 0 ? 'is-negative' : 'is-positive'}>{money(selected.projected, currency)}</strong></div>
      <div className="projection-chart-flow-summary"><span className="projection-value-income"><i className="income"/><small>Receitas</small><b>{money(selected.income, currency)}</b></span><span className="projection-value-expense"><i className="expense"/><small>Despesas</small><b>{money(selected.expense, currency)}</b></span></div>
    </div>
    <div className="projection-chart-legend" aria-label="Legenda do gráfico">
      <span><i className="income"/>Receitas</span><span><i className="expense"/>Despesas</span><span><i className="balance"/>Saldo</span>
    </div>
    <div className="projection-chart-plot">
      <svg viewBox="0 0 360 242" role="img" aria-labelledby="projection-chart-title projection-chart-description">
        <desc id="projection-chart-description">Barras de receitas e despesas e linha do saldo projetado nos próximos seis meses. Selecione um mês abaixo para ver os valores.</desc>
        <line className="projection-chart-axis" x1="8" y1="132" x2="352" y2="132"/>
        {points.map((point, index) => {
          const x = centers[index];
          const incomeHeight = point.income / maxFlow * 100;
          const expenseHeight = point.expense / maxFlow * 100;
          return <g key={point.month}>
            {index === selectedMonth && <rect className="projection-chart-selection" x={x - 27} y="18" width="54" height="120" rx="13"/>}
            <rect className="projection-chart-income" x={x - 19} y={132 - incomeHeight} width="17" height={Math.max(2, incomeHeight)} rx="5"><title>{monthName(point.month, true)} · receitas previstas: {money(point.income, currency)}</title></rect>
            <rect className="projection-chart-expense" x={x + 3} y={132 - expenseHeight} width="17" height={Math.max(2, expenseHeight)} rx="5"><title>{monthName(point.month, true)} · despesas previstas: {money(point.expense, currency)}</title></rect>
          </g>;
        })}
        <line className="projection-chart-balance-guide" x1="8" y1="231" x2="352" y2="231"/>
        <path className="projection-chart-area" d={area}/><path className="projection-chart-line" d={line}/>
        {points.map((point, index) => <g key={point.month}><circle className={`projection-chart-point${index === selectedMonth ? ' selected' : ''}`} cx={centers[index]} cy={balanceY(point.projected)} r={index === selectedMonth ? 7 : 5}><title>{monthName(point.month, true)} · saldo projetado: {money(point.projected, currency)}</title></circle></g>)}
      </svg>
    </div>
    <div className="projection-chart-months" role="group" aria-label="Selecione um mês para consultar os valores">{points.map((point,index)=><button type="button" key={point.month} aria-pressed={index===selectedMonth} aria-label={`Ver ${monthName(point.month,true)}`} onClick={()=>setSelectedMonth(index)}>{monthName(point.month)}</button>)}</div>
    <details className="projection-chart-values"><summary>Ver valores dos outros meses</summary><div className="projection-chart-table-wrap"><table><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Saldo projetado</th></tr></thead><tbody>{points.map(point=><tr key={point.month}><th scope="row">{monthName(point.month,true)}</th><td className="projection-value-income">{money(point.income,currency)}</td><td className="projection-value-expense">{money(point.expense,currency)}</td><td className={point.projected<0?'projection-value-expense':'projection-value-balance'}>{money(point.projected,currency)}</td></tr>)}</tbody></table></div></details>
    <details className="projection-chart-method"><summary>Como calculamos</summary><p>O saldo parte dos saldos cadastrados e considera pendências e faturas associadas às contas selecionadas. Transferências entram no saldo, mas não são classificadas como receita ou despesa.</p></details>
  </section>;
}
