import { BriefcaseBusiness } from 'lucide-react';
import { money, type FinanceData } from './finance-data';

export function InvestmentsScreen({ data }: { data: FinanceData }) {
  const investments = (data.investments || []).filter(item => item.active);
  const total = investments.reduce((n, item) => n + item.currentValueBrl, 0);
  const cost = investments.reduce((n, item) => n + item.costValueBrl, 0);
  const investmentAccounts = data.accounts.filter(account => investments.some(item => item.accountId === account.id));
  const accountTotals = new Map(investmentAccounts.map(account => [account.id, investments.filter(item => item.accountId === account.id).reduce((sum, item) => sum + item.currentValueBrl, 0)]));
  const byType = [...investments.reduce((map, item) => map.set(item.type, (map.get(item.type) || 0) + item.currentValueBrl), new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1]);
  return <section className="investments-screen" aria-labelledby="investments-title">
    <div className="investments-hero"><div><span className="eyebrow">PATRIMÔNIO</span><h2 id="investments-title">Seus investimentos, no lugar</h2><p>Acompanhe posições e distribuição em uma leitura simples. Este módulo é somente consulta.</p></div><BriefcaseBusiness size={42}/></div>
    <div className="reports-cards"><article><span>Valor atual</span><strong>{money(total)}</strong><small>posições ativas</small></article><article><span>Valor aplicado</span><strong>{money(cost)}</strong><small>base disponível no backup</small></article><article><span>Variação estimada</span><strong className={total - cost >= 0 ? '' : 'budget-negative'}>{money(total - cost)}</strong><small>sem considerar vendas</small></article></div>
    {investmentAccounts.length > 0 && <section className="investment-accounts" aria-label="Contas dos investimentos"><div className="finance-section-title"><div><h3>Contas dos investimentos</h3><p>As posições foram associadas às contas NOMAD e RICO do backup.</p></div></div><div className="investment-account-grid">{investmentAccounts.map(account => <article key={account.id}><span>{account.name}</span><strong>{money(accountTotals.get(account.id) || 0)}</strong><small>valor das posições · saldo em conta {money(account.balance, account.currency)}</small></article>)}</div></section>}
    <section className="panel investment-panel"><div className="finance-section-title"><div><h3>Posições</h3><p>{investments.length} ativos no backup</p></div></div>{investments.length ? <div className="investment-list">{investments.map(item => <article key={item.id}><div className="investment-main"><b>{item.ticker}</b><span>{item.name} · {item.broker}</span><strong>{money(item.currentValueBrl)}</strong></div><small>{item.type} · {item.quantity.toLocaleString('pt-BR')} {item.quantity === 1 ? 'unidade' : 'unidades'}</small></article>)}</div> : <p className="finance-empty">Abra um backup com investimentos para visualizar seu patrimônio.</p>}</section>
    {byType.length > 0 && <section className="panel investment-panel"><div className="finance-section-title"><h3>Distribuição por tipo</h3></div><div className="report-bars">{byType.map(([type, value]) => <div className="report-bar-row" key={type}><div><b>{type}</b><span>{money(value)} · {total ? Math.round(value / total * 100) : 0}%</span></div><div className="report-bar-track"><i style={{ width: `${total ? Math.max(2, Math.round(value / total * 100)) : 2}%` }}/></div></div>)}</div></section>}
    <p className="reports-note">Cotações e valores são os registrados no backup. O TUUDO não envia ordens nem conecta a corretoras nesta etapa.</p>
  </section>;
}
