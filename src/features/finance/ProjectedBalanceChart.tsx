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
  const [chartMode, setChartMode] = useState<'flow' | 'balance'>('flow');
  if (!points.length) return null;

  const selected = points[Math.min(selectedMonth, points.length - 1)];
  const maxFlow = Math.max(1, ...points.flatMap(point => [point.income, point.expense]));
  const values = points.map(point => point.projected);
  const centers = points.map((_, index) => 30 + index * 60);
  const minBalance = Math.min(...values);
  const maxBalance = Math.max(...values);
  const balanceRange = Math.max(1, maxBalance - minBalance);
  const balanceY = (value: number) => 144 - ((value - minBalance) / balanceRange) * 84;
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${centers[index]} ${balanceY(point.projected)}`).join(' ');
  const balanceArea = `${line} L ${centers[centers.length - 1]} 158 L ${centers[0]} 158 Z`;

  return <section className="projection-chart panel" aria-labelledby="projection-chart-title">
    <div className="projection-chart-heading">
      <div><span className="eyebrow">PROJEÇÃO · 6 MESES</span><h3 id="projection-chart-title">Movimento previsto</h3><p>Compare os valores esperados e a trajetória do saldo.</p></div>
    </div>
    <div className="projection-chart-selected" aria-live="polite">
      <div className="projection-chart-selected-heading"><span className="projection-chart-selected-month">{monthName(selected.month, true)}</span><span className="projection-chart-forecast-tag">PREVISTO</span></div>
      <div className="projection-chart-balance-summary"><span>Saldo no fim do mês</span><strong>{money(selected.projected, currency)}</strong></div>
      <div className="projection-chart-flow-summary"><article className="projection-value-income"><span><i className="income"/>Receitas</span><b>{money(selected.income, currency)}</b></article><article className="projection-value-expense"><span><i className="expense"/>Despesas</span><b>{money(selected.expense, currency)}</b></article></div>
    </div>
    <div className="projection-chart-switch" role="group" aria-label="Tipo de gráfico">
      <button type="button" aria-pressed={chartMode === 'flow'} className={chartMode === 'flow' ? 'active' : ''} onClick={() => setChartMode('flow')}>Entradas e saídas</button>
      <button type="button" aria-pressed={chartMode === 'balance'} className={chartMode === 'balance' ? 'active' : ''} onClick={() => setChartMode('balance')}>Saldo projetado</button>
    </div>
    <div className="projection-chart-legend" aria-label="Legenda do gráfico">
      {chartMode === 'flow' ? <><span><i className="income"/>Receitas</span><span><i className="expense"/>Despesas</span></> : <span><i className="balance"/>Saldo projetado</span>}
    </div>
    <div className="projection-chart-plot">
      {chartMode === 'flow' ? <svg viewBox="0 0 360 188" role="img" aria-label={`Receitas e despesas previstas entre ${monthName(points[0].month, true)} e ${monthName(points[5].month, true)}`}>
        <line className="projection-chart-axis" x1="8" y1="145" x2="352" y2="145"/>
        {points.map((point, index) => {
          const x = centers[index];
          const incomeHeight = point.income / maxFlow * 100;
          const expenseHeight = point.expense / maxFlow * 100;
          return <g key={point.month} className={index === selectedMonth ? 'is-selected' : ''}>
            <rect className="projection-chart-income" x={x - 20} y={145 - incomeHeight} width="18" height={Math.max(2, incomeHeight)} rx="5"><title>{monthName(point.month, true)} · receitas previstas: {money(point.income, currency)}</title></rect>
            <rect className="projection-chart-expense" x={x + 3} y={145 - expenseHeight} width="18" height={Math.max(2, expenseHeight)} rx="5"><title>{monthName(point.month, true)} · despesas previstas: {money(point.expense, currency)}</title></rect>
          </g>;
        })}
      </svg> : <svg viewBox="0 0 360 188" role="img" aria-label={`Trajetória do saldo projetado entre ${monthName(points[0].month, true)} e ${monthName(points[5].month, true)}`}>
        <line className="projection-chart-balance-guide" x1="8" y1="158" x2="352" y2="158"/>
        <path className="projection-chart-area" d={balanceArea}/>
        <path className="projection-chart-line" d={line}/>
        {points.map((point, index) => <g key={point.month}><circle className={`projection-chart-point${index === selectedMonth ? ' selected' : ''}`} cx={centers[index]} cy={balanceY(point.projected)} r={index === selectedMonth ? 6 : 4}><title>{monthName(point.month, true)} · saldo projetado: {money(point.projected, currency)}</title></circle></g>)}
      </svg>}
    </div>
    <div className="projection-chart-months" role="group" aria-label="Selecione um mês para consultar os valores">{points.map((point,index)=><button type="button" key={point.month} aria-pressed={index===selectedMonth} aria-label={`Ver ${monthName(point.month,true)}`} onClick={()=>setSelectedMonth(index)}>{monthName(point.month)}</button>)}</div>
    <details className="projection-chart-values"><summary>Ver valores dos outros meses</summary><div className="projection-chart-table-wrap"><table><thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Saldo projetado</th></tr></thead><tbody>{points.map(point=><tr key={point.month}><th scope="row">{monthName(point.month,true)}</th><td className="projection-value-income">{money(point.income,currency)}</td><td className="projection-value-expense">{money(point.expense,currency)}</td><td className={point.projected<0?'projection-value-expense':'projection-value-balance'}>{money(point.projected,currency)}</td></tr>)}</tbody></table></div></details>
    <details className="projection-chart-method"><summary>Como calculamos</summary><p>O saldo parte dos saldos cadastrados e considera pendências e faturas associadas às contas selecionadas. Transferências entram no saldo, mas não são classificadas como receita ou despesa.</p></details>
  </section>;
}
