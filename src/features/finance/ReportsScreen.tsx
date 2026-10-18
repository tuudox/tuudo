import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { money, type FinanceData } from './finance-data';

export function ReportsScreen({ data, month, currency }: { data: FinanceData; month: string; currency: string }) {
  const cash = data.movements.filter(m => m.date.startsWith(month) && m.type === 'despesa');
  const card = data.charges.filter(c => c.month === month && c.status !== 'paga');
  const byCategory = new Map<string, number>();
  cash.forEach(m => byCategory.set(m.category, (byCategory.get(m.category) || 0) + m.cents));
  card.forEach(c => byCategory.set(c.category, (byCategory.get(c.category) || 0) + c.cents));
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const totalExpense = categories.reduce((n, [, value]) => n + value, 0);
  const income = data.movements.filter(m => m.date.startsWith(month) && m.type === 'receita').reduce((n, m) => n + m.cents, 0);
  const largest = categories[0];
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(`${month}-15T12:00:00`));
  return <section className="reports-screen" aria-labelledby="reports-title">
    <div className="reports-hero"><div><span className="eyebrow">LEITURA DO MÊS</span><h2 id="reports-title">Para onde foi seu dinheiro</h2><p>Uma visão simples para perceber padrões antes de decidir o próximo passo.</p></div><BarChart3 size={42} aria-hidden="true"/></div>
    <div className="reports-cards"><article><span><TrendingDown size={16}/> Saídas</span><strong>{money(totalExpense, currency)}</strong><small>conta e cartão juntos</small></article><article><span><TrendingUp size={16}/> Entradas</span><strong>{money(income, currency)}</strong><small>receitas registradas</small></article><article><span>Maior categoria</span><strong>{largest ? largest[0] : '—'}</strong><small>{largest ? money(largest[1], currency) : 'Sem lançamentos'}</small></article></div>
    <section className="panel report-category-panel"><div className="finance-section-title"><div><h3>Gastos por categoria</h3><p>{monthLabel} · despesas pagas, pendentes e faturas abertas</p></div><span>{categories.length} categorias</span></div>{categories.length ? <div className="report-bars">{categories.map(([category, value]) => { const percent = totalExpense ? Math.round(value / totalExpense * 100) : 0; return <div className="report-bar-row" key={category}><div><b>{category}</b><span>{money(value, currency)} · {percent}%</span></div><div className="report-bar-track"><i style={{width:`${Math.max(2, percent)}%`}}/></div></div>; })}</div> : <p className="finance-empty">Ainda não há despesas para analisar neste mês.</p>}</section>
    <p className="reports-note">A análise é informativa: não altera lançamentos, limites ou faturas. Compras de cartão entram quando ainda estão em aberto para refletir o compromisso assumido.</p>
  </section>;
}
