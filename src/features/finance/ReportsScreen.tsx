import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Lightbulb, TrendingDown, TrendingUp, WalletCards } from 'lucide-react';
import { money, type FinanceData } from './finance-data';
import { analyzeMonth, dailyExpenses, monthLabel, shiftReportMonth } from './reports-data';
import { capitalizePtBr } from '../../lib/pt-br-format';
import { useUiPreferences } from '../../preferences/ui-preferences';
import { FinanceMonthPicker } from './FinanceMonthPicker';
import { MoneyValue } from './MoneyValue';

type Props = { data: FinanceData; month: string; currency: string; userId?: string };

export function ReportsScreen({ data, month: initialMonth, currency: initialCurrency }: Props) {
  const [month, setMonth] = useState(initialMonth);
  const { hideValues } = useUiPreferences();
  const [selectedDate, setSelectedDate] = useState('');
  const currencies = [...new Set(data.accounts.map(account => account.currency))];
  const [currency, setCurrency] = useState(currencies.includes(initialCurrency) ? initialCurrency : currencies[0] || 'BRL');
  const current = useMemo(() => analyzeMonth(data, month, currency), [data, month, currency]);
  const dailySpending = useMemo(() => dailyExpenses(data, month, currency), [data, month, currency]);
  const dailySpendingByDate = useMemo(() => new Map(dailySpending.map(day => [day.date, day])), [dailySpending]);
  const maxDailySpending = Math.max(0, ...dailySpending.map(day => day.cents));
  const [todayInSaoPaulo] = useState(() => {
    const todayParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    return `${todayParts.find(part => part.type === 'year')?.value}-${todayParts.find(part => part.type === 'month')?.value}-${todayParts.find(part => part.type === 'day')?.value}`;
  });
  const selectedHeatmapDate = selectedDate.startsWith(`${month}-`) ? selectedDate : month === todayInSaoPaulo.slice(0, 7) ? todayInSaoPaulo : dailySpending.reduce((largest, day) => day.cents > (dailySpendingByDate.get(largest)?.cents ?? -1) ? day.date : largest, `${month}-01`);
  const selectedHeatmapDay = dailySpendingByDate.get(selectedHeatmapDate);
  const [yearNumber, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(yearNumber, monthNumber, 0).getDate();
  const firstDayOffset = new Date(yearNumber, monthNumber - 1, 1).getDay();
  const heatmapCells = Array.from({ length: Math.ceil((firstDayOffset + daysInMonth) / 7) * 7 }, (_, index) => index < firstDayOffset || index >= firstDayOffset + daysInMonth ? null : index - firstDayOffset + 1);
  const previousMonth = shiftReportMonth(month, -1);
  const previous = useMemo(() => analyzeMonth(data, previousMonth, currency), [data, previousMonth, currency]);
  const trend = useMemo(() => Array.from({ length: 6 }, (_, index) => analyzeMonth(data, shiftReportMonth(month, index - 5), currency)), [data, month, currency]);
  const maxTrend = Math.max(1, ...trend.flatMap(item => [item.income, item.expenses]));
  const net = current.income - current.expenses;
  const expenseChange = current.expenses - previous.expenses;
  const expenseChangePercent = previous.expenses ? Math.round(expenseChange / previous.expenses * 100) : null;
  const previousCategoryValues = new Map(previous.byCategory);
  const currentCategoryValues = new Map(current.byCategory);
  const categoryChanges = [...new Set([...previousCategoryValues.keys(), ...currentCategoryValues.keys()])]
    .map(category => ({ category, cents: (currentCategoryValues.get(category) || 0) - (previousCategoryValues.get(category) || 0) }))
    .filter(item => item.cents !== 0)
    .sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents))
    .slice(0, 3);
  const topCategory = current.byCategory[0];
  const categorySpend = current.byCategory.reduce((sum, [, value]) => sum + value, 0);
  const hasTransactions = current.income !== 0 || current.expenses !== 0 || current.investmentBuys !== 0 || current.investmentSales !== 0;
  const insights: string[] = [];
  if (expenseChangePercent !== null && previous.expenses > 0 && Math.abs(expenseChangePercent) >= 10) {
    insights.push(`Suas saídas ${expenseChange > 0 ? 'subiram' : 'caíram'} ${Math.abs(expenseChangePercent)}% em relação a ${monthLabel(previousMonth)}.`);
  }
  if (topCategory && categorySpend > 0) {
    insights.push(`${topCategory[0]} concentra ${Math.round(topCategory[1] / categorySpend * 100)}% das despesas deste mês.`);
  }
  if (current.income > 0) {
    const savingsRate = Math.round(net / current.income * 100);
    const resultLabel = hideValues ? 'Valor oculto' : money(Math.abs(net), currency);
    insights.push(net >= 0 ? `O resultado parcial está positivo em ${resultLabel} (${savingsRate}% das entradas analisadas).` : `As saídas superam as entradas em ${resultLabel} neste período.`);
  }
  if (!insights.length) insights.push('Registre alguns meses de movimentações para o TUUDO identificar tendências e mudanças nos seus hábitos.');

  return <section className="reports-screen" aria-labelledby="reports-title">
    <header className="reports-hero">
      <div><span className="eyebrow">Visão financeira</span><h2 id="reports-title">Entenda seus movimentos</h2><p>Entradas, saídas e patrimônio em perspectiva.</p></div>
      <div className="reports-hero-controls" aria-label="Período da análise">
        <div className="finance-month"><button type="button" aria-label="Mês anterior" onClick={() => setMonth(value => shiftReportMonth(value, -1))}><ArrowLeft size={18}/></button><FinanceMonthPicker month={month} onChange={setMonth} className="reports-month-choice"/><button type="button" aria-label="Próximo mês" onClick={() => setMonth(value => shiftReportMonth(value, 1))}><ArrowRight size={18}/></button></div>
        {currencies.length > 1 && <label>Moeda<select aria-label="Moeda da análise" value={currency} onChange={event => setCurrency(event.target.value)}>{currencies.map(value => <option key={value}>{value}</option>)}</select></label>}
      </div>
      <BarChart3 size={35} aria-hidden="true"/>
    </header>

    <div className="reports-cards reports-overview">
      <article><span><ArrowDownLeft size={16}/> Entradas registradas</span><strong><MoneyValue cents={current.income} currency={currency} /></strong><small>Inclui lançamentos pendentes · <MoneyValue cents={current.accountIncome} currency={currency} /> em contas{current.dividends ? <> · <MoneyValue cents={current.dividends} /> em proventos</> : ''}</small></article>
      <article><span><ArrowUpRight size={16}/> Saídas registradas</span><strong><MoneyValue cents={current.expenses} currency={currency} /></strong><small>Inclui despesas pendentes · <MoneyValue cents={current.accountExpenses} currency={currency} /> em contas{currency === 'BRL' ? <> · <MoneyValue cents={current.cardExpenses} /> em compras no cartão</> : ''}</small></article>
      <article className={net < 0 ? 'reports-negative' : 'reports-positive'}><span>{net < 0 ? <TrendingDown size={16}/> : <TrendingUp size={16}/>} Resultado registrado</span><strong><MoneyValue cents={net} currency={currency} /></strong><small>Inclui valores pendentes; consulte o impacto pendente e a projeção de caixa</small></article>
      <article><span><WalletCards size={16}/> Impacto pendente</span><strong><MoneyValue cents={current.pendingNet} currency={currency} /></strong><small><MoneyValue cents={current.pendingExpenses - current.pendingCardExpenses} currency={currency} /> a pagar em contas · <MoneyValue cents={current.pendingCardExpenses} currency={currency} /> em faturas · <MoneyValue cents={current.pendingIncome} currency={currency} /> a receber</small></article>
    </div>
    {(current.reimbursableExpenses>0||current.reimbursementReceived>0||current.reimbursementPending>0)&&<p className="report-reimbursement-note">Despesas reembolsáveis ficam fora dos gastos pessoais: <MoneyValue cents={current.reimbursableExpenses} currency={currency} /> em despesas · <MoneyValue cents={current.reimbursementReceived} currency={currency} /> recebidos · <MoneyValue cents={current.reimbursementPending} currency={currency} /> pendentes de reembolso.</p>}

    <section className="panel report-panel expense-heatmap-panel" aria-labelledby="expense-heatmap-title">
      <div className="finance-section-title"><div><h3 id="expense-heatmap-title"><CalendarDays size={18}/> Mapa de gastos</h3><p>Cada dia mostra o total de despesas em {monthLabel(month)} · {currency}.</p></div><span>{dailySpending.length} dias com lançamentos</span></div>
      <div className="expense-heatmap-weekdays" aria-hidden="true">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => <span key={day}>{day}</span>)}</div>
      <div className="expense-heatmap-grid" role="group" aria-label={`Gastos diários de ${monthLabel(month)}`}>
        {heatmapCells.map((day, index) => {
          if (day === null) return <span className="expense-heatmap-empty" key={`empty-${index}`} aria-hidden="true"/>;
          const date = `${month}-${String(day).padStart(2, '0')}`;
          const spending = dailySpendingByDate.get(date);
          const cents = spending?.cents ?? 0;
          const level = cents <= 0 || maxDailySpending <= 0 ? 0 : Math.max(1, Math.ceil(cents / maxDailySpending * 4));
          const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.abs(cents) / 100);
          const entryCount=spending?.entries.length||0;
          const label = `${day} de ${monthLabel(month)}: ${hideValues ? 'Valor oculto' : money(cents, currency)} em gastos${entryCount ? `, ${entryCount} ${entryCount===1?'lançamento':'lançamentos'}` : ', sem lançamentos'}`;
          return <button type="button" key={date} className={`expense-heatmap-day level-${level}${selectedHeatmapDate === date ? ' is-selected' : ''}`} aria-label={label} aria-pressed={selectedHeatmapDate === date} title={label} onClick={() => setSelectedDate(date)}><span>{day}</span>{cents !== 0 && <b>{hideValues ? '•••' : `${cents < 0 ? '−' : ''}${compact}`}</b>}</button>;
        })}
      </div>
      <div className="expense-heatmap-footer"><div className="expense-heatmap-legend" aria-label="Intensidade dos gastos"><span>Menos</span>{[0, 1, 2, 3, 4].map(level => <i key={level} className={`level-${level}`} aria-hidden="true"/>)}<span>Mais</span></div><p>Inclui despesas pagas e pendentes em contas e compras no cartão pela data da compra. Pagamentos de faturas não são contados novamente.</p></div>
      <div className="expense-heatmap-detail" aria-live="polite"><div><h4>{capitalizePtBr(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${selectedHeatmapDate}T12:00:00`)))}</h4><strong><MoneyValue cents={selectedHeatmapDay?.cents ?? 0} currency={currency} /></strong></div>{selectedHeatmapDay?.entries.length ? <ul>{selectedHeatmapDay.entries.map(entry => <li key={entry.id}><span><b>{entry.title}</b><small>{entry.category} · {entry.source}</small></span><strong className={entry.cents < 0 ? 'is-credit' : ''}>{entry.cents < 0 ? '− ' : ''}<MoneyValue cents={Math.abs(entry.cents)} currency={currency} /></strong></li>)}</ul> : <p>Sem despesas registradas neste dia.</p>}</div>
    </section>

    <div className="reports-grid">
      <section className="panel report-panel report-trend-panel" aria-labelledby="report-trend-title">
        <div className="finance-section-title"><div><h3 id="report-trend-title">Entradas e saídas</h3><p>Comparação dos últimos seis meses · {currency}</p></div><span><i className="report-legend-income"/> Entradas <i className="report-legend-expense"/> Saídas</span></div>
        <div className="report-trend-chart" role="img" aria-label={`Gráfico de entradas e saídas nos últimos seis meses em ${currency}`}>
          {trend.map(item => <div className="report-trend-month" key={item.month} aria-label={`${monthLabel(item.month, { month: 'short', year: 'numeric' })}: entradas ${hideValues ? 'Valor oculto' : money(item.income, currency)}, saídas ${hideValues ? 'Valor oculto' : money(item.expenses, currency)}`}>
            <div className="report-trend-bars"><i className="income" style={{ height: `${item.income ? Math.max(3, item.income / maxTrend * 100) : 0}%` }} title={`Entradas: ${hideValues ? 'Valor oculto' : money(item.income, currency)}`}/><i className="expense" style={{ height: `${item.expenses ? Math.max(3, item.expenses / maxTrend * 100) : 0}%` }} title={`Saídas: ${hideValues ? 'Valor oculto' : money(item.expenses, currency)}`}/></div>
            <span>{monthLabel(item.month, { month: 'short' }).replace('.', '')}</span>
          </div>)}
        </div>
      </section>

      <section className="panel report-panel report-comparison-panel" aria-labelledby="report-comparison-title">
        <div className="finance-section-title"><div><h3 id="report-comparison-title">Comparado ao mês anterior</h3><p>{monthLabel(previousMonth, { month: 'long' })} → {monthLabel(month, { month: 'long' })}</p></div></div>
        <div className="report-comparison-value"><span>Variação das despesas</span><strong className={expenseChange > 0 ? 'is-negative' : 'is-positive'}>{expenseChange > 0 ? '+' : expenseChange < 0 ? '−' : ''}<MoneyValue cents={Math.abs(expenseChange)} currency={currency} /></strong></div>
        <p>{expenseChangePercent === null ? 'Ainda não há despesas no mês anterior para comparar.' : `${Math.abs(expenseChangePercent)}% ${expenseChange > 0 ? 'a mais' : expenseChange < 0 ? 'a menos' : 'sem mudança'} que no mês anterior.`}</p>
        <div className="report-comparison-track" aria-hidden="true"><i style={{ width: `${Math.min(100, current.expenses / Math.max(1, current.expenses, previous.expenses) * 100)}%` }}/></div>
        <small>Atual: <MoneyValue cents={current.expenses} currency={currency} /> · Anterior: <MoneyValue cents={previous.expenses} currency={currency} /></small>
        {categoryChanges.length > 0 && <div className="report-category-changes"><h4>Maiores mudanças por categoria</h4>{categoryChanges.map(item => <div key={item.category}><span>{item.category}</span><b className={item.cents > 0 ? 'is-negative' : 'is-positive'}>{item.cents > 0 ? '+' : '−'}<MoneyValue cents={Math.abs(item.cents)} currency={currency} /></b></div>)}<small>Diferença entre os valores registrados nos dois meses.</small></div>}
      </section>

      {currency === 'BRL' && (current.investmentBuys || current.investmentSales || current.dividends) ? <section className="panel report-panel report-investment-panel" aria-labelledby="report-investment-title">
        <div className="finance-section-title"><div><h3 id="report-investment-title">Movimentos de investimentos</h3><p>Operações registradas no período · valores convertidos para reais</p></div></div>
        <dl><div><dt>Compras de ativos</dt><dd><MoneyValue cents={current.investmentBuys} /></dd></div><div><dt>Vendas de ativos</dt><dd><MoneyValue cents={current.investmentSales} /></dd></div><div><dt>Dividendos e rendimentos</dt><dd><MoneyValue cents={current.dividends} /></dd></div></dl>
        <small>Compras e vendas ficam separadas das despesas de consumo. Proventos entram nas receitas da análise e creditam a conta de caixa escolhida.</small>
      </section> : null}
    </div>

    <section className="reports-insights" aria-labelledby="report-insights-title"><div className="reports-insights-icon"><Lightbulb size={20}/></div><div><span className="eyebrow">PONTOS PARA OBSERVAR</span><h3 id="report-insights-title">O que os números mostram</h3><ul>{insights.map((insight, index) => <li key={index}>{insight}</li>)}</ul></div></section>
    <p className="reports-note">As dicas são leituras dos lançamentos, não recomendações financeiras. Transferências e câmbio não entram como renda ou despesa. {currency === 'USD' ? 'Compras de cartão e investimentos são mostrados em reais e ficam fora desta moeda.' : 'As compras de cartão entram pela fatura; o pagamento da fatura não é contado novamente.'}</p>
    {!hasTransactions && <p className="finance-empty">Não há movimentações neste mês. Use as setas para consultar outro período.</p>}
  </section>;
}
