import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Lightbulb, PieChart, TrendingDown, TrendingUp, WalletCards } from 'lucide-react';
import { money, projectBalance, type FinanceData } from './finance-data';
import { analyzeMonth, monthLabel, shiftReportMonth } from './reports-data';
import { supabase } from '../../lib/supabase';

type Props = { data: FinanceData; month: string; currency: string; userId?: string };

export function ReportsScreen({ data, month: initialMonth, currency: initialCurrency, userId }: Props) {
  const [month, setMonth] = useState(initialMonth);
  const [budgetState, setBudgetState] = useState<{ key: string; rows: Record<string, number> }>({ key: '', rows: {} });
  const currencies = [...new Set(data.accounts.map(account => account.currency))];
  const [currency, setCurrency] = useState(currencies.includes(initialCurrency) ? initialCurrency : currencies[0] || 'BRL');
  const current = useMemo(() => analyzeMonth(data, month, currency), [data, month, currency]);
  const reportAccountIds = useMemo(() => new Set(data.accounts.filter(account => account.currency === currency).map(account => account.id)), [data.accounts, currency]);
  const projection = useMemo(() => projectBalance(data, month, reportAccountIds), [data, month, reportAccountIds]);
  const previousMonth = shiftReportMonth(month, -1);
  const previous = useMemo(() => analyzeMonth(data, previousMonth, currency), [data, previousMonth, currency]);
  const trend = useMemo(() => Array.from({ length: 6 }, (_, index) => analyzeMonth(data, shiftReportMonth(month, index - 5), currency)), [data, month, currency]);
  const maxTrend = Math.max(1, ...trend.flatMap(item => [item.income, item.expenses]));
  const net = current.income - current.expenses;
  const expenseChange = current.expenses - previous.expenses;
  const expenseChangePercent = previous.expenses ? Math.round(expenseChange / previous.expenses * 100) : null;
  const topCategory = current.byCategory[0];
  const categorySpend = current.byCategory.reduce((sum, [, value]) => sum + value, 0);
  const hasTransactions = current.income !== 0 || current.expenses !== 0 || current.investmentBuys !== 0 || current.investmentSales !== 0;
  const budgetKey = `${userId || ''}:${month}:${currency}`;
  const budgets = budgetState.key === budgetKey ? budgetState.rows : {};

  useEffect(() => {
    let active = true;
    if (!userId || !supabase) return () => { active = false; };
    void Promise.resolve(supabase.from('category_budgets').select('category,limit_cents').eq('user_id', userId).eq('month', `${month}-01`).eq('currency', currency))
      .then(({ data: rows, error }) => {
        if (!active) return;
        setBudgetState({ key: budgetKey, rows: error ? {} : Object.fromEntries((rows ?? []).map(row => [row.category, Number(row.limit_cents)])) });
      }).catch(() => active && setBudgetState({ key: budgetKey, rows: {} }));
    return () => { active = false; };
  }, [budgetKey, currency, month, userId]);

  const insights: string[] = [];
  if (expenseChangePercent !== null && previous.expenses > 0 && Math.abs(expenseChangePercent) >= 10) {
    insights.push(`Suas saídas ${expenseChange > 0 ? 'subiram' : 'caíram'} ${Math.abs(expenseChangePercent)}% em relação a ${monthLabel(previousMonth)}.`);
  }
  if (topCategory && categorySpend > 0) {
    insights.push(`${topCategory[0]} concentra ${Math.round(topCategory[1] / categorySpend * 100)}% das despesas deste mês.`);
  }
  const overBudget = current.byCategory.find(([category, value]) => budgets[category] > 0 && value > budgets[category]);
  if (overBudget) insights.push(`${overBudget[0]} passou do limite definido em ${money(overBudget[1] - budgets[overBudget[0]], currency)}.`);
  if (current.income > 0) {
    const savingsRate = Math.round(net / current.income * 100);
    insights.push(net >= 0 ? `O resultado parcial está positivo em ${money(net, currency)} (${savingsRate}% das entradas analisadas).` : `As saídas superam as entradas em ${money(Math.abs(net), currency)} neste período.`);
  }
  if (!insights.length) insights.push('Registre alguns meses de movimentações para o TUUDO identificar tendências e mudanças nos seus hábitos.');

  return <section className="reports-screen" aria-labelledby="reports-title">
    <header className="reports-hero">
      <div><span className="eyebrow">Visão financeira</span><h2 id="reports-title">Entenda seus movimentos</h2><p>Entradas, saídas e patrimônio em perspectiva.</p></div>
      <div className="reports-hero-controls" aria-label="Período da análise">
        <div className="finance-month"><button type="button" aria-label="Mês anterior" onClick={() => setMonth(value => shiftReportMonth(value, -1))}><ArrowLeft size={18}/></button><h3 aria-live="polite">{monthLabel(month, { month: 'long', year: 'numeric' })}</h3><button type="button" aria-label="Próximo mês" onClick={() => setMonth(value => shiftReportMonth(value, 1))}><ArrowRight size={18}/></button></div>
        {currencies.length > 1 && <label>Moeda<select aria-label="Moeda da análise" value={currency} onChange={event => setCurrency(event.target.value)}>{currencies.map(value => <option key={value}>{value}</option>)}</select></label>}
      </div>
      <BarChart3 size={35} aria-hidden="true"/>
    </header>

    <div className="reports-cards reports-overview">
      <article><span><ArrowDownLeft size={16}/> Entradas registradas</span><strong>{money(current.income, currency)}</strong><small>Inclui lançamentos pendentes · {money(current.accountIncome, currency)} em contas{current.dividends ? ` · ${money(current.dividends)} em proventos` : ''}</small></article>
      <article><span><ArrowUpRight size={16}/> Saídas registradas</span><strong>{money(current.expenses, currency)}</strong><small>Inclui despesas pendentes · {money(current.accountExpenses, currency)} em contas{currency === 'BRL' ? ` · ${money(current.cardExpenses)} em compras no cartão` : ''}</small></article>
      <article className={net < 0 ? 'reports-negative' : 'reports-positive'}><span>{net < 0 ? <TrendingDown size={16}/> : <TrendingUp size={16}/>} Resultado registrado</span><strong>{money(net, currency)}</strong><small>Inclui valores pendentes; consulte o impacto pendente e a projeção de caixa</small></article>
      <article><span><WalletCards size={16}/> Impacto pendente</span><strong>{money(current.pendingNet, currency)}</strong><small>{money(current.pendingExpenses - current.pendingCardExpenses, currency)} a pagar em contas · {money(current.pendingCardExpenses, currency)} em faturas · {money(current.pendingIncome, currency)} a receber</small></article>
    </div>

    <section className="reports-projection" aria-label="Saldo projetado no fim do mês"><div><span className="eyebrow">PROJEÇÃO DE CAIXA</span><h3>Saldo estimado no fim de {monthLabel(month)}</h3><p>Saldo atual das contas selecionadas, com entradas, despesas e faturas previstas até o fim do mês.</p></div>{projection ? <div className="reports-projection-value"><strong>{money(projection.projected, currency)}</strong>{projection.unassignedInvoices > 0 && <small>{projection.unassignedInvoices} fatura(s) sem conta de pagamento; projeção incompleta.</small>}</div> : <div className="reports-projection-value"><strong>—</strong><small>Registre uma data-base dos saldos em Resumo e contas para calcular.</small></div>}</section>

    <div className="reports-grid">
      <section className="panel report-panel report-trend-panel" aria-labelledby="report-trend-title">
        <div className="finance-section-title"><div><h3 id="report-trend-title">Entradas e saídas</h3><p>Comparação dos últimos seis meses · {currency}</p></div><span><i className="report-legend-income"/> Entradas <i className="report-legend-expense"/> Saídas</span></div>
        <div className="report-trend-chart" role="img" aria-label={`Gráfico de entradas e saídas nos últimos seis meses em ${currency}`}>
          {trend.map(item => <div className="report-trend-month" key={item.month} aria-label={`${monthLabel(item.month, { month: 'short', year: 'numeric' })}: entradas ${money(item.income, currency)}, saídas ${money(item.expenses, currency)}`}>
            <div className="report-trend-bars"><i className="income" style={{ height: `${item.income ? Math.max(3, item.income / maxTrend * 100) : 0}%` }} title={`Entradas: ${money(item.income, currency)}`}/><i className="expense" style={{ height: `${item.expenses ? Math.max(3, item.expenses / maxTrend * 100) : 0}%` }} title={`Saídas: ${money(item.expenses, currency)}`}/></div>
            <span>{monthLabel(item.month, { month: 'short' }).replace('.', '')}</span>
          </div>)}
        </div>
      </section>

      <section className="panel report-panel report-comparison-panel" aria-labelledby="report-comparison-title">
        <div className="finance-section-title"><div><h3 id="report-comparison-title">Comparado ao mês anterior</h3><p>{monthLabel(previousMonth, { month: 'long' })} → {monthLabel(month, { month: 'long' })}</p></div></div>
        <div className="report-comparison-value"><span>Variação das despesas</span><strong className={expenseChange > 0 ? 'is-negative' : 'is-positive'}>{expenseChange > 0 ? '+' : expenseChange < 0 ? '−' : ''}{money(Math.abs(expenseChange), currency)}</strong></div>
        <p>{expenseChangePercent === null ? 'Ainda não há despesas no mês anterior para comparar.' : `${Math.abs(expenseChangePercent)}% ${expenseChange > 0 ? 'a mais' : expenseChange < 0 ? 'a menos' : 'sem mudança'} que no mês anterior.`}</p>
        <div className="report-comparison-track" aria-hidden="true"><i style={{ width: `${Math.min(100, current.expenses / Math.max(1, current.expenses, previous.expenses) * 100)}%` }}/></div>
        <small>Atual: {money(current.expenses, currency)} · Anterior: {money(previous.expenses, currency)}</small>
      </section>

      <section className="panel report-panel report-category-panel" aria-labelledby="report-category-title">
        <div className="finance-section-title"><div><h3 id="report-category-title"><PieChart size={18}/> Despesas por categoria</h3><p>{monthLabel(month)} · conta e cartão sem duplicar pagamentos</p></div><span>{current.byCategory.length} categorias</span></div>
        {current.byCategory.length ? <div className="report-bars">{current.byCategory.map(([category, value]) => {
          const percent = categorySpend ? Math.round(value / categorySpend * 100) : 0;
          return <div className="report-bar-row" key={category}><div><b>{category}</b><span>{money(value, currency)} · {percent}%</span></div><div className="report-bar-track"><i style={{ width: `${Math.max(2, percent)}%` }}/></div></div>;
        })}</div> : <p className="finance-empty">Ainda não há despesas para analisar neste mês.</p>}
      </section>

      {Object.values(budgets).some(limit => limit > 0) && currency === 'BRL' ? <section className="panel report-panel report-budget-panel" aria-labelledby="report-budget-title">
        <div className="finance-section-title"><div><h3 id="report-budget-title">Orçamento do mês</h3><p>Realizado e previsto por categoria</p></div></div>
        <div className="report-budget-list">{Object.entries(budgets).filter(([, limit]) => limit > 0).sort((a, b) => (current.byCategory.find(([name]) => name === b[0])?.[1] || 0) - (current.byCategory.find(([name]) => name === a[0])?.[1] || 0)).map(([category, limit]) => {
          const spent = current.byCategory.find(([name]) => name === category)?.[1] || 0;
          const percent = Math.round(spent / limit * 100);
          return <div className="report-budget-row" key={category}><div><b>{category}</b><span>{money(spent, currency)} de {money(limit, currency)} · {percent}%</span></div><div className="budget-track"><span className={percent >= 100 ? 'over' : percent >= 80 ? 'near' : ''} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}/></div></div>;
        })}</div>
      </section> : null}

      {currency === 'BRL' && (current.investmentBuys || current.investmentSales || current.dividends) ? <section className="panel report-panel report-investment-panel" aria-labelledby="report-investment-title">
        <div className="finance-section-title"><div><h3 id="report-investment-title">Movimentos de investimentos</h3><p>Operações registradas no período · valores convertidos para reais</p></div></div>
        <dl><div><dt>Compras de ativos</dt><dd>{money(current.investmentBuys)}</dd></div><div><dt>Vendas de ativos</dt><dd>{money(current.investmentSales)}</dd></div><div><dt>Dividendos e rendimentos</dt><dd>{money(current.dividends)}</dd></div></dl>
        <small>Compras e vendas ficam separadas das despesas de consumo. Proventos entram nas receitas da análise e creditam a conta de caixa escolhida.</small>
      </section> : null}
    </div>

    <section className="reports-insights" aria-labelledby="report-insights-title"><div className="reports-insights-icon"><Lightbulb size={20}/></div><div><span className="eyebrow">PONTOS PARA OBSERVAR</span><h3 id="report-insights-title">O que os números mostram</h3><ul>{insights.map((insight, index) => <li key={index}>{insight}</li>)}</ul></div></section>
    <p className="reports-note">As dicas são leituras dos lançamentos, não recomendações financeiras. Transferências e câmbio não entram como renda ou despesa. {currency === 'USD' ? 'Compras de cartão e investimentos são mostrados em reais e ficam fora desta moeda.' : 'As compras de cartão entram pela fatura; o pagamento da fatura não é contado novamente.'}</p>
    {!hasTransactions && <p className="finance-empty">Não há movimentações neste mês. Use as setas para consultar outro período.</p>}
  </section>;
}
