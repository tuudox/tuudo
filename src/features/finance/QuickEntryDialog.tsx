import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, CreditCard, Eye, EyeOff, Wallet } from 'lucide-react';
import { maskAmount, readAmount, saveCardPurchase, saveEntry } from './entry-actions';
import { suggestInvoiceMonth } from './card-actions';
import { useUiPreferences } from '../../preferences/ui-preferences';
import { inferExpenseClassification, type ExpenseFrequency, type ExpensePriority, type FinanceData } from './finance-data';
import {isParentExpenseCategory,isReimbursableExpense,reimbursementClaims} from './reimbursements';

type QuickKind = 'despesa' | 'receita' | 'cartao';
type Suggestion = { title: string; category: string; cents: number; recordedAt?: string; accountId?: string; cardId?: string; expensePriority?:ExpensePriority; expenseFrequency?:ExpenseFrequency };
type Props = { data: FinanceData; onChange: (data: FinanceData) => void; onClose: () => void; onManageAccounts: () => void };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export function QuickEntryDialog({ data, onChange, onClose, onManageAccounts }: Props) {
  const preferences = useUiPreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<QuickKind>('despesa');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Outros');
  const initialClassification=inferExpenseClassification('Outros');
  const [expensePriority,setExpensePriority]=useState<ExpensePriority>(initialClassification.expensePriority);
  const [expenseFrequency,setExpenseFrequency]=useState<ExpenseFrequency>(initialClassification.expenseFrequency);
  const [reimbursable,setReimbursable]=useState(false);
  const [isReimbursement,setIsReimbursement]=useState(false);
  const [reimbursementOf,setReimbursementOf]=useState('');
  const [accountId, setAccountId] = useState(() => data.accounts.find(account => !account.archived && !/nomad|rico/i.test(account.name) && !data.investments?.some(item => item.accountId === account.id) && !data.investmentOperations?.some(item => item.accountId === account.id))?.id || '');
  const [cardId, setCardId] = useState('');
  const [date] = useState(today);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [showAmount, setShowAmount] = useState(false);
  const accounts = useMemo(() => data.accounts.filter(account => !account.archived && !/nomad|rico/i.test(account.name) && !data.investments?.some(item => item.accountId === account.id) && !data.investmentOperations?.some(item => item.accountId === account.id)), [data.accounts, data.investments, data.investmentOperations]);
  const accountCurrency=kind==='cartao'?'BRL':data.accounts.find(account=>account.id===accountId)?.currency||'BRL';
  const availableClaims=reimbursementClaims(data,{currency:accountCurrency}).filter(claim=>claim.available>0);
  const history = useMemo<Suggestion[]>(() => kind === 'cartao'
    ? data.charges.filter(item => !item.refundOf).map(item => ({ title: item.title, category: item.category, cents: item.cents, recordedAt: item.recordedAt || item.date, cardId: item.cardId,expensePriority:item.expensePriority,expenseFrequency:item.expenseFrequency }))
    : data.movements.filter(item => item.type === kind).map(item => ({ title: item.title, category: item.category, cents: item.cents, recordedAt: item.recordedAt || item.date, accountId: item.accountId,expensePriority:item.expensePriority,expenseFrequency:item.expenseFrequency })), [data.charges, data.movements, kind]);
  const suggestions = useMemo(() => {
    const seen = new Set<string>();
    return [...history].sort((a, b) => Number(normalize(b.title) === normalize(title.trim())) - Number(normalize(a.title) === normalize(title.trim())) || (b.recordedAt || '').localeCompare(a.recordedAt || '')).filter(item => {
      const key = normalize(item.title) + '|' + item.category;
      if (!title.trim() || !normalize(item.title).includes(normalize(title)) || seen.has(key)) return false;
      seen.add(key); return true;
    }).slice(0, 4);
  }, [history, title]);
  const categories = [...new Set([...data.movements.map(item => item.category), ...data.charges.map(item => item.category), 'Alimentação', 'Transporte', 'Saúde', 'Casa', 'Lazer', 'Outros'])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    titleRef.current?.focus();
    return () => node?.close();
  }, []);

  function choose(item: Suggestion) {
    setTitle(item.title); setCategory(item.category); setAmount(maskAmount(String(item.cents)));setReimbursable(isReimbursableExpense(item));
    const inferred=inferExpenseClassification(item.category,item.title);setExpensePriority(item.expensePriority||inferred.expensePriority);setExpenseFrequency(item.expenseFrequency||inferred.expenseFrequency);
    if (item.accountId && accounts.some(account => account.id === item.accountId)) setAccountId(item.accountId);
    if (item.cardId && data.cards.some(card => card.active && card.id === item.cardId)) setCardId(item.cardId);
    setShowSuggestions(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      const cents = readAmount(amount);
      const id = crypto.randomUUID();
      const cleanTitle = title.trim();
      if (kind === 'cartao') {
        const card = data.cards.find(item => item.id === cardId && item.active);
        if (!card) throw new Error('Escolha um cartão ativo.');
        const cleanCategory=category.trim()||'Outros';
        onChange(saveCardPurchase(data, { id, cardId, title: cleanTitle, category: cleanCategory, date, month: suggestInvoiceMonth(data, cardId, date), cents, installments: 1, amountMode: 'total',expensePriority,expenseFrequency,reimbursable:reimbursable||isParentExpenseCategory(cleanCategory) }));
      } else {
        if (!accounts.some(account => account.id === accountId)) throw new Error('Escolha uma conta do dia a dia.');
        const cleanCategory=category.trim()||'Outros';
        if(kind==='receita'&&isReimbursement&&!reimbursementOf)throw new Error('Escolha a despesa que está sendo reembolsada.');
        onChange(saveEntry(data, { id, type: kind, title: cleanTitle, date, cents, accountId, toId: '', category: cleanCategory, status: 'pago',expensePriority,expenseFrequency,reimbursable:kind==='despesa'&&(reimbursable||isParentExpenseCategory(cleanCategory)),reimbursementOf:kind==='receita'&&isReimbursement?reimbursementOf||undefined:undefined }));
      }
      setSaved(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar. Confira os campos.'); }
  }

  return <dialog ref={dialog} className="modal quick-entry-dialog" aria-labelledby="quick-entry-title" onCancel={onClose}>
    {saved ? <div className="quick-entry-success"><span aria-hidden="true">✓</span><h2 id="quick-entry-title">Lançamento salvo</h2><p>{kind === 'cartao' ? 'A compra foi incluída na próxima fatura disponível.' : 'O saldo da conta foi atualizado.'}</p><button className="primary" type="button" onClick={onClose}>Concluir</button></div> : <form noValidate onSubmit={submit}>
      <div className="quick-entry-heading"><span className="quick-entry-mark"><Wallet size={20}/></span><div><h2 id="quick-entry-title">Lançamento rápido</h2><p>Registre em poucos toques e volte ao seu dia.</p></div><button type="button" className="quick-entry-close" aria-label="Fechar lançamento rápido" onClick={onClose}>×</button></div>
      <div className="quick-kind" role="group" aria-label="Tipo de lançamento">
        <button type="button" aria-pressed={kind === 'despesa'} onClick={() => { setKind('despesa'); setError(''); }}><ArrowUpRight size={17}/>Despesa</button>
        <button type="button" aria-pressed={kind === 'receita'} onClick={() => { setKind('receita'); setError(''); }}><ArrowDownLeft size={17}/>Receita</button>
        <button type="button" aria-pressed={kind === 'cartao'} onClick={() => { setKind('cartao'); setError(''); }}><CreditCard size={17}/>Cartão</button>
      </div>
      <label className="quick-description">Descrição<input ref={titleRef} aria-label="Descrição do lançamento" autoComplete="off" maxLength={160} required value={title} onFocus={() => setShowSuggestions(true)} onChange={event => { setTitle(event.target.value); setShowSuggestions(true); }}/></label>
      {showSuggestions && suggestions.length > 0 && <ul className="quick-suggestions" aria-label="Lançamentos anteriores">{suggestions.map(item => <li key={`${item.title}-${item.category}`}><button type="button" onClick={() => choose(item)}><span><b>{item.title}</b><small>{item.category}</small></span><strong>{preferences.hideValues ? '••••••' : maskAmount(String(item.cents))}</strong></button></li>)}</ul>}
      <div className="quick-amount"><div className="quick-amount-label"><label htmlFor="quick-entry-amount">Valor</label>{preferences.hideValues && <button type="button" aria-label={showAmount ? 'Ocultar valor do lançamento' : 'Mostrar valor do lançamento'} onClick={() => setShowAmount(value => !value)}>{showAmount ? <EyeOff size={16}/> : <Eye size={16}/>}<span>{showAmount ? 'Ocultar' : 'Revelar'}</span></button>}</div><input id="quick-entry-amount" aria-label="Valor do lançamento" type={preferences.hideValues && !showAmount ? 'password' : 'text'} inputMode="numeric" autoComplete="off" placeholder="R$ 0,00" value={amount} onChange={event => { try { setAmount(maskAmount(event.target.value)); setError(''); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Valor inválido.'); } }}/></div>
      <div className="quick-entry-fields">
        {kind === 'cartao' ? <label>Cartão<select aria-label="Cartão do lançamento" required value={cardId} onChange={event => setCardId(event.target.value)}><option value="">Escolha o cartão</option>{data.cards.filter(card => card.active).map(card => <option key={card.id} value={card.id}>{card.name}</option>)}</select></label> : accounts.length ? <label>Conta<select aria-label="Conta do lançamento" required value={accountId || accounts[0]?.id || ''} onChange={event => setAccountId(event.target.value)}>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label> : <div className="quick-no-account"><p>Cadastre uma conta para lançar receita ou despesa.</p><button type="button" className="capture" onClick={onManageAccounts}>Abrir contas</button></div>}
        <label>Categoria<select aria-label="Categoria do lançamento" value={category} onChange={event => {setCategory(event.target.value);const inferred=inferExpenseClassification(event.target.value,title);setExpensePriority(inferred.expensePriority);setExpenseFrequency(inferred.expenseFrequency);if((kind==='despesa'||kind==='cartao')&&isParentExpenseCategory(event.target.value))setReimbursable(true);if(kind==='receita'&&event.target.value.toLocaleLowerCase('pt-BR').includes('reembolso'))setIsReimbursement(true);}}>{categories.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        {(kind==='despesa'||kind==='cartao')&&<label className="quick-reimbursement-toggle"><span><input type="checkbox" checked={reimbursable||isParentExpenseCategory(category)} onChange={event=>setReimbursable(event.target.checked)}/> Despesa reembolsável</span><small>Fica fora dos gastos pessoais e da divisão percentual.</small></label>}
        {kind==='receita'&&<label className="quick-reimbursement-toggle"><span><input type="checkbox" checked={isReimbursement} onChange={event=>{setIsReimbursement(event.target.checked);if(event.target.checked&&!category.toLocaleLowerCase('pt-BR').includes('reembolso'))setCategory('Reembolso');if(!event.target.checked)setReimbursementOf('');}}/> Reembolso recebido</span><small>Entra na conta, mas não é tratado como renda pessoal.</small></label>}
        {kind==='receita'&&isReimbursement&&<label>Despesa reembolsada<select aria-label="Despesa reembolsada" required value={reimbursementOf} onChange={event=>setReimbursementOf(event.target.value)}><option value="">Escolha a despesa</option>{availableClaims.map(claim=><option key={claim.key} value={claim.key}>{claim.title} · faltam {(claim.available/100).toLocaleString('pt-BR',{minimumFractionDigits:2})}</option>)}</select></label>}
        {(kind==='despesa'||kind==='cartao')&&<><label>Prioridade<select aria-label="Prioridade do gasto" value={expensePriority} onChange={event=>setExpensePriority(event.target.value as ExpensePriority)}><option value="essential">Essencial</option><option value="important">Importante</option><option value="flexible">Flexível</option></select></label><label>Frequência<select aria-label="Frequência do gasto" value={expenseFrequency} onChange={event=>setExpenseFrequency(event.target.value as ExpenseFrequency)}><option value="fixed">Fixo</option><option value="variable">Variável</option><option value="occasional">Ocasional</option></select></label></>}
      </div>
      <p className="quick-entry-hint">{kind === 'cartao' ? 'Compra à vista na próxima fatura. Para parcelar, use Lançamentos.' : 'Registrado como realizado e refletido no saldo.'}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="quick-entry-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button type="submit" className="primary" disabled={kind !== 'cartao' && accounts.length === 0}>Salvar lançamento</button></div>
    </form>}
  </dialog>;
}
