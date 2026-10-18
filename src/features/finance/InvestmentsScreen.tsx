import { useMemo, useState, type FormEvent } from 'react';
import { BriefcaseBusiness, Plus, TrendingUp, WalletCards, X } from 'lucide-react';
import { money, type FinanceData, type InvestmentOperation } from './finance-data';
import { deleteInvestmentOperation, investmentOperationBrl, investmentPositions, saveInvestmentOperation, type InvestmentOperationInput } from './investment-actions';
import { maskAmount, readAmount } from './entry-actions';

type Props={data:FinanceData;onChange:(data:FinanceData)=>void};
const today=()=>{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;};
const amountText=(cents:number)=>new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(cents/100);
const numberValue=(value:string)=>Number(value.includes(',')?value.replace(/\./g,'').replace(',','.'):value);
const optionalAmount=(value:string)=>value?Math.round(Number(value.replace(/\./g,'').replace(',','.'))*100):0;

function OperationForm({data,operation,onClose,onSave}:{data:FinanceData;operation?:InvestmentOperation;onClose:()=>void;onSave:(input:InvestmentOperationInput)=>void}){
  const existing=operation;
  const [kind,setKind]=useState<InvestmentOperation['kind']>(existing?.kind||'compra');
  const [ticker,setTicker]=useState(existing?.ticker||'');
  const [name,setName]=useState(existing?.name||'');
  const [assetType,setAssetType]=useState(existing?.assetType||'Ações');
  const [quantity,setQuantity]=useState(existing?String(existing.quantity).replace('.',','):'');
  const [amount,setAmount]=useState(existing?amountText(existing.amountCents):'');
  const [fee,setFee]=useState(existing?amountText(existing.feeCents):'');
  const [date,setDate]=useState(existing?.date||today());
  const [broker,setBroker]=useState(existing?.broker||'');
  const [accountId,setAccountId]=useState(existing?.accountId||'');
  const [currency,setCurrency]=useState<'BRL'|'USD'>(existing?.currency||'BRL');
  const [rate,setRate]=useState(existing?String(existing.fxRateToBrl).replace('.',','):'');
  const [dividendType,setDividendType]=useState<NonNullable<InvestmentOperation['dividendType']>>(existing?.dividendType||'dividendo');
  const [notes,setNotes]=useState(existing?.notes||'');
  const [error,setError]=useState('');
  const accounts=data.accounts.filter(account=>!account.archived&&(/nomad|rico/i.test(account.name)||data.investments?.some(item=>item.accountId===account.id)||data.investmentOperations?.some(item=>item.accountId===account.id)));
  const brokerNames=[...new Set([...(data.investments||[]).map(item=>item.broker),...accounts.map(item=>item.name),'NOMAD','RICO'])].filter(Boolean);
  const knownAssets=useMemo(()=>[...(data.investments||[]).map(item=>({ticker:item.ticker,name:item.name,type:item.type,currency:item.currency,broker:item.broker,accountId:item.accountId})),...(data.investmentOperations||[]).map(item=>({ticker:item.ticker,name:item.name,type:item.assetType,currency:item.currency,broker:item.broker,accountId:item.accountId}))].filter((item,index,all)=>all.findIndex(other=>other.ticker.toLocaleUpperCase('pt-BR')===item.ticker.toLocaleUpperCase('pt-BR'))===index),[data.investments,data.investmentOperations]);
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError('');
    try{
      const normalizedTicker=ticker.trim().toLocaleUpperCase('pt-BR');
      const asset=knownAssets.find(item=>item.ticker.toLocaleUpperCase('pt-BR')===normalizedTicker);
      onSave({id:existing?.id,kind,date,broker:broker||accounts.find(item=>item.id===accountId)?.name||'NOMAD',accountId:accountId||undefined,ticker:normalizedTicker,name:name.trim()||asset?.name||normalizedTicker,assetType:asset?.type||assetType,quantity:kind==='dividendo'?0:numberValue(quantity),amountCents:readAmount(amount),feeCents:optionalAmount(fee),currency,fxRateToBrl:currency==='BRL'?1:numberValue(rate),dividendType:kind==='dividendo'?dividendType:undefined,notes});
      onClose();
    }catch(reason){setError(reason instanceof Error?reason.message:'Confira os dados da operação.');}
  }
  return <dialog open className="investment-dialog" aria-labelledby="investment-dialog-title"><form onSubmit={submit}>
    <div className="investment-dialog-head"><div><span className="eyebrow">CARTEIRA</span><h3 id="investment-dialog-title">{existing?'Editar operação':'Registrar operação'}</h3></div><button type="button" className="capture" aria-label="Fechar" onClick={onClose}><X size={18}/></button></div>
    <label>O que você recebeu ou fez<select aria-label="Tipo de operação" value={kind} onChange={event=>setKind(event.target.value as InvestmentOperation['kind'])}><option value="compra">Compra de ativo</option><option value="venda">Venda de ativo</option><option value="dividendo">Dividendo ou rendimento</option></select></label>
    {kind==='dividendo'&&<label>Tipo de rendimento<select aria-label="Tipo de rendimento" value={dividendType} onChange={event=>setDividendType(event.target.value as NonNullable<InvestmentOperation['dividendType']>)}><option value="dividendo">Dividendo</option><option value="jcp">Juros sobre capital (JCP)</option><option value="rendimento">Rendimento de fundo</option><option value="outro">Outro provento</option></select></label>}
    <div className="investment-form-grid"><label>Ativo<select aria-label="Ativo" value={ticker} onChange={event=>{setTicker(event.target.value);const asset=knownAssets.find(item=>item.ticker===event.target.value);if(asset){setName(asset.name);setAssetType(asset.type);setCurrency(asset.currency==='USD'?'USD':'BRL');if(asset.accountId){setAccountId(asset.accountId);setBroker(asset.broker);}}}}><option value="">Escolha ou informe abaixo</option>{knownAssets.map(item=><option key={item.ticker} value={item.ticker}>{item.ticker} · {item.name}</option>)}</select><input aria-label="Código do ativo" required maxLength={20} value={ticker} onChange={event=>setTicker(event.target.value)} placeholder="Código, ex.: ITSA4"/></label><label>Nome do ativo<input aria-label="Nome do ativo" maxLength={120} value={name} onChange={event=>setName(event.target.value)} placeholder="Nome para identificar"/></label></div>
    {kind!=='dividendo'&&<div className="investment-form-grid"><label>Quantidade<input aria-label="Quantidade" required inputMode="decimal" value={quantity} onChange={event=>setQuantity(event.target.value.replace(/[^\d,.]/g,''))} placeholder="Ex.: 10"/></label><label>Classe do ativo<select aria-label="Classe do ativo" value={assetType} onChange={event=>setAssetType(event.target.value)}><option>Ações</option><option>Fundos imobiliários</option><option>ETFs</option><option>Renda fixa</option><option>Criptomoedas</option><option>Stocks</option><option>REITs</option><option>ETFs internacionais</option><option>Outros</option></select></label></div>}
    <div className="investment-form-grid"><label>{kind==='dividendo'?'Valor recebido':'Valor bruto'}<input aria-label="Valor da operação" required inputMode="numeric" value={amount} onChange={event=>{try{setAmount(maskAmount(event.target.value));setError('');}catch(reason){setError(reason instanceof Error?reason.message:'Valor inválido.');}}} placeholder="0,00"/></label><label>Moeda<select aria-label="Moeda da operação" value={currency} onChange={event=>{const next=event.target.value as 'BRL'|'USD';setCurrency(next);if(accounts.some(account=>account.id===accountId&&account.currency!==next))setAccountId('');}}><option value="BRL">BRL · Real</option><option value="USD">USD · Dólar</option></select></label></div>
    {currency==='USD'&&<label>Cotação do dólar em reais<input aria-label="Cotação do dólar" required inputMode="decimal" value={rate} onChange={event=>setRate(event.target.value.replace(/[^\d,.]/g,''))} placeholder="Ex.: 5,50"/></label>}
    <div className="investment-form-grid"><label>Taxas e custos<input aria-label="Taxas e custos" inputMode="numeric" value={fee} onChange={event=>{try{setFee(maskAmount(event.target.value));setError('');}catch(reason){setError(reason instanceof Error?reason.message:'Valor inválido.');}}} placeholder="0,00"/></label><label>Data<input aria-label="Data da operação" required type="date" min={data.balanceDate||undefined} value={date} onChange={event=>setDate(event.target.value)}/></label></div>
    {accounts.length>0?<label>Conta que movimenta o dinheiro<select aria-label="Conta de caixa" required value={accountId} onChange={event=>{setAccountId(event.target.value);const account=accounts.find(item=>item.id===event.target.value);if(account){setBroker(account.name);setCurrency(account.currency as 'BRL'|'USD');}}}><option value="">Escolha a conta</option>{accounts.map(item=><option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select></label>:<label>Corretora<select aria-label="Corretora" required value={broker} onChange={event=>setBroker(event.target.value)}><option value="">Escolha uma corretora</option>{brokerNames.map(item=><option key={item}>{item}</option>)}</select></label>}
    <label>Observação (opcional)<input maxLength={200} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Ex.: lote ou referência"/></label>
    {error&&<p className="investment-error" role="alert">{error}</p>}
    <p className="investment-form-note">{existing&&existing.cashApplied!==true?'Esta operação foi registrada antes da conciliação do caixa. Ao salvar, o valor atualizado será aplicado agora; excluí-la não altera o saldo da conta.': 'A compra debita valor e taxas da conta escolhida. Vendas e proventos creditam o valor líquido. Ao editar ou excluir, o saldo é corrigido junto.'} A moeda da operação deve corresponder à da conta. Não registre a mesma operação também em Lançamentos.</p>
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button className="primary" type="submit">Salvar operação</button></div>
  </form></dialog>;
}

export function InvestmentsScreen({ data,onChange }: Props) {
  const [editing,setEditing]=useState<InvestmentOperation|undefined>();
  const [formOpen,setFormOpen]=useState(false);
  const [filter,setFilter]=useState<'todas'|'compra'|'venda'|'dividendo'>('todas');
  const positions=investmentPositions(data);
  const total=positions.reduce((n,item)=>n+item.currentValueBrl,0);
  const cost=positions.reduce((n,item)=>n+item.costValueBrl,0);
  const operations=data.investmentOperations||[];
  const [thisYear]=useState(()=>String(new Date().getFullYear()));
  const dividends=operations.filter(item=>item.kind==='dividendo');
  const dividendYear=dividends.filter(item=>item.date.startsWith(thisYear)).reduce((sum,item)=>sum+investmentOperationBrl(item),0);
  const dividendTotal=dividends.reduce((sum,item)=>sum+investmentOperationBrl(item),0);
  const accountTotals=new Map(data.accounts.filter(account=>positions.some(item=>item.accountId===account.id)||(data.investmentOperations||[]).some(item=>item.accountId===account.id)).map(account=>[account.id,positions.filter(item=>item.accountId===account.id).reduce((sum,item)=>sum+item.currentValueBrl,0)]));
  const byType=[...positions.reduce((map,item)=>map.set(item.type,(map.get(item.type)||0)+item.currentValueBrl),new Map<string,number>()).entries()].sort((a,b)=>b[1]-a[1]);
  const visibleOperations=operations.filter(item=>filter==='todas'||item.kind===filter).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  function save(input:InvestmentOperationInput){onChange(saveInvestmentOperation(data,input));setEditing(undefined);setFormOpen(false);}
  function remove(item:InvestmentOperation){const cashNote=item.cashApplied===true?' O efeito no saldo da conta será revertido.':' Como esta operação foi registrada antes da conciliação, o saldo da conta não será alterado.';if(!window.confirm(`Excluir a operação de ${item.ticker} em ${item.date.split('-').reverse().join('/')}?${cashNote}`))return;try{onChange(deleteInvestmentOperation(data,item.id));}catch(error){window.alert(error instanceof Error?error.message:'Não foi possível excluir esta operação.');}}
  return <section className="investments-screen" aria-labelledby="investments-title">
    <div className="investments-hero"><div><span className="eyebrow">PATRIMÔNIO · NOMAD E RICO</span><h2 id="investments-title">Sua carteira, em movimento</h2><p>Posições, operações e proventos reunidos num só lugar.</p></div><div className="investment-hero-action"><BriefcaseBusiness size={34}/><button className="investment-add" onClick={()=>{setEditing(undefined);setFormOpen(true);}}><Plus size={17}/>Registrar operação</button></div></div>
    <div className="reports-cards investment-overview"><article><span><WalletCards size={15}/> Valor da carteira</span><strong>{money(total)}</strong><small>posições ativas estimadas</small></article><article><span><TrendingUp size={15}/> Variação em aberto</span><strong className={total-cost>=0?'':'budget-negative'}>{money(total-cost)}</strong><small>valor atual menos custo dos ativos mantidos</small></article><article><span>Proventos em {thisYear}</span><strong>{money(dividendYear)}</strong><small>{money(dividendTotal)} recebidos no histórico</small></article></div>
    {data.balanceDate&&<p className="investment-baseline">Posições do backup em {data.balanceDate.split('-').reverse().join('/')} · operações posteriores atualizam esta base.</p>}
    {accountTotals.size>0&&<section className="investment-accounts" aria-label="Contas dos investimentos"><div className="finance-section-title"><div><h3>Contas de investimentos</h3><p>Saldo da conta e valor dos ativos aparecem separados.</p></div></div><div className="investment-account-grid">{data.accounts.filter(account=>accountTotals.has(account.id)).map(account=><article key={account.id}><span>{account.name}</span><strong>{money(accountTotals.get(account.id)||0)}</strong><small>ativos · saldo em conta {money(account.balance,account.currency)}</small></article>)}</div></section>}
    <section className="panel investment-panel"><div className="finance-section-title"><div><h3>Posições</h3><p>{positions.length} ativos na carteira</p></div></div>{positions.length?<div className="investment-list">{positions.map(item=><article key={item.id}><div className="investment-main"><b>{item.ticker}</b><span>{item.name} · {item.broker}</span><strong>{money(item.currentValueBrl)}</strong></div><small>{item.type} · {item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})} {item.quantity===1?'unidade':'unidades'} · custo {money(item.costValueBrl)}</small></article>)}</div>:<p className="finance-empty">Nenhum ativo na carteira. Registre uma compra para começar.</p>}</section>
    {byType.length>0&&<section className="panel investment-panel"><div className="finance-section-title"><h3>Distribuição por tipo</h3></div><div className="report-bars">{byType.map(([type,value])=><div className="report-bar-row" key={type}><div><b>{type}</b><span>{money(value)} · {total?Math.round(value/total*100):0}%</span></div><div className="report-bar-track"><i style={{width:`${total?Math.max(2,Math.round(value/total*100)):2}%`}}/></div></div>)}</div></section>}
    <section className="panel investment-panel investment-operations-panel"><div className="finance-section-title"><div><h3>Operações e proventos</h3><p>{operations.length} registros · compra, venda e rendimentos</p></div><button className="capture" onClick={()=>{setEditing(undefined);setFormOpen(true);}}><Plus size={16}/> Registrar</button></div><div className="investment-filters" aria-label="Filtrar operações">{(['todas','compra','venda','dividendo'] as const).map(value=><button type="button" aria-pressed={filter===value} key={value} onClick={()=>setFilter(value)}>{value==='todas'?'Todas':value==='dividendo'?'Dividendos':value==='compra'?'Compras':'Vendas'}</button>)}</div>
      {visibleOperations.length?<div className="investment-operation-list">{visibleOperations.map(item=><article key={item.id}><div className={`investment-operation-mark ${item.kind}`} aria-hidden="true">{item.kind==='compra'?'+':item.kind==='venda'?'−':'↗'}</div><div className="investment-operation-description"><b>{item.ticker} · {item.name}</b><span>{item.kind==='dividendo'?({dividendo:'Dividendo',jcp:'JCP',rendimento:'Rendimento',outro:'Provento'}[item.dividendType||'outro']):item.kind==='compra'?'Compra':'Venda'} · {item.broker}{item.notes?` · ${item.notes}`:''}</span><small>{item.date.split('-').reverse().join('/')} · {item.kind!=='dividendo'?`${item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})} un. · `:''}{item.currency} · equivalente em reais</small></div><strong>{money(investmentOperationBrl(item))}</strong><div className="investment-operation-actions"><button className="capture" aria-label={`Editar operação ${item.ticker}`} onClick={()=>{setEditing(item);setFormOpen(true);}}>Editar</button><button className="capture entry-delete" aria-label={`Excluir operação ${item.ticker}`} onClick={()=>remove(item)}>Excluir</button></div></article>)}</div>:<p className="finance-empty">{operations.length?'Nenhuma operação neste filtro.':'Suas compras, vendas e dividendos aparecem aqui depois de registrados.'}</p>}
    </section>
    {formOpen&&<OperationForm key={editing?.id||'new'} data={data} operation={editing} onClose={()=>{setEditing(undefined);setFormOpen(false);}} onSave={save}/>}
    <p className="reports-note">Estimativas usam os valores registrados; o TUUDO não consulta cotações nem envia ordens à corretora. Operações anteriores ao saldo-base do backup não são aceitas para evitar duplicidade.</p>
  </section>;
}
