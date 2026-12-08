import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, Headphones, PencilLine, Plus, RefreshCw, TrendingUp, WalletCards, X } from 'lucide-react';
import { type FinanceData, type InvestmentOperation, type InvestmentQuote } from './finance-data';
import { captureInvestmentHistory, deleteInvestmentOperation, investmentOperationBrl, investmentPositions, investmentPerformance, investmentReplayIssues, mergeInvestmentQuotes, saveInvestmentOperation, saveManualInvestmentQuote, saveInvestmentTransfer, type InvestmentOperationInput, type InvestmentPosition } from './investment-actions';
import { maskAmount, readAmount } from './entry-actions';
import { supabase } from '../../lib/supabase';
import { monthlyDividendHistory, monthlyPortfolioHistory, positionInsights } from './investment-insights';
import { InvestmentTaxScreen } from './InvestmentTaxScreen';
import { InvestmentNewsCard } from './InvestmentNewsCard';
import { MoneyValue } from './MoneyValue';

type Props={data:FinanceData;onChange:(data:FinanceData)=>void};
const noInvestmentQuotes:InvestmentQuote[]=[];
function QuoteUpdater({data,onChange}:{data:FinanceData;onChange:(data:FinanceData)=>void}){
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const eligible=useMemo(()=>[...new Map(investmentPositions(data).filter(item=>item.currency==='USD'||/^[A-Z]{4}\d{1,2}$/.test(item.ticker.toLocaleUpperCase('pt-BR'))).map(item=>[item.ticker.toLocaleUpperCase('pt-BR'),item.ticker.toLocaleUpperCase('pt-BR')])).values()],[data]);
  const quotes=data.investmentQuotes||noInvestmentQuotes;
  const quoteByTicker=useMemo(()=>new Map(quotes.map(item=>[item.ticker.toLocaleUpperCase('pt-BR'),item])),[quotes]);
  const latest=quotes.reduce<string|undefined>((value,item)=>!value||item.fetchedAt>value?item.fetchedAt:value,undefined);
  const refresh=useCallback(async(force=false,only?:string[])=>{
    const now=Date.now();
    const symbols=eligible.filter(ticker=>{const fetchedAt=quoteByTicker.get(ticker)?.fetchedAt;return (!only||only.includes(ticker))&&(force||!fetchedAt||now-Date.parse(fetchedAt)>=24*60*60*1000);});
    if(!symbols.length){setNotice('As cotações disponíveis foram consultadas nas últimas 24 horas.');return;}
    if(!supabase){setNotice('Não foi possível conectar ao serviço de cotações.');return;}
    setBusy(true);setNotice('');
    let result:unknown=null,error:unknown=null;
    try{const response=await supabase.functions.invoke('investment-quotes',{body:{symbols}});result=response.data;error=response.error;}catch(reason){error=reason;}finally{setBusy(false);}
    if(error||!result){setNotice('Falha ao consultar cotações. Os valores registrados foram mantidos.');return;}
    const response=result as {quotes?:InvestmentQuote[];unavailable?:string[];needsToken?:boolean;needsAlphaVantageToken?:boolean;providerLimitReached?:boolean};
    if(response.quotes?.length){onChange(mergeInvestmentQuotes(data,response.quotes));}
    const parts:string[]=[];
    if(response.quotes?.length)parts.push(`${response.quotes.length} ativo${response.quotes.length===1?'':'s'} atualizado${response.quotes.length===1?'':'s'}`);
    if(response.needsToken)parts.push('adicione BRAPI_API_TOKEN nos segredos do Supabase para ampliar os ativos cobertos');
    if(response.needsAlphaVantageToken)parts.push('adicione ALPHA_VANTAGE_API_KEY nos segredos do Supabase para consultar ativos dos EUA');
    if(response.providerLimitReached)parts.push('limite diário da fonte dos EUA atingido; tente novamente amanhã');
    else if(response.unavailable?.length)parts.push(`sem cotação: ${response.unavailable.join(', ')}; mantive os valores registrados`);
    setNotice(parts.join(' · ')||'Nenhuma cotação nova foi encontrada. Os valores registrados foram mantidos.');
  },[data,eligible,onChange,quoteByTicker]);
  return <div className="investment-quote-controls">{eligible.length>0?<button type="button" className="capture" disabled={busy} onClick={()=>void refresh(true)}><RefreshCw size={15} className={busy?'investment-quote-spin':''}/>{busy?'Consultando…':'Atualizar cotações'}</button>:<small>Cotações para B3 em reais e ativos dos EUA em dólar.</small>}{latest&&<small>Última consulta: {new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(latest))}</small>}{notice&&<small role="status">{notice}</small>}</div>;
}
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
  // Any active cash account can fund purchases or receive proceeds, including bank accounts
  // such as Nubank where brokerage and checking share the same balance.
  const accounts=data.accounts.filter(account=>!account.archived);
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
    {accounts.length>0?<label>{kind==='compra'?'Conta de origem do investimento':kind==='dividendo'?'Conta que recebe o dividendo':'Conta que recebe a venda'}<select aria-label="Conta de caixa" required value={accountId} onChange={event=>{setAccountId(event.target.value);const account=accounts.find(item=>item.id===event.target.value);if(account){setBroker(account.name);setCurrency(account.currency as 'BRL'|'USD');}}}><option value="">Escolha a conta</option>{accounts.map(item=><option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select></label>:<label>Corretora<select aria-label="Corretora" required value={broker} onChange={event=>setBroker(event.target.value)}><option value="">Escolha uma corretora</option>{brokerNames.map(item=><option key={item}>{item}</option>)}</select></label>}
    <label>Observação (opcional)<input maxLength={200} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Ex.: lote ou referência"/></label>
    {error&&<p className="investment-error" role="alert">{error}</p>}
    <p className="investment-form-note">{existing&&existing.cashApplied!==true?'Esta operação foi registrada antes da conciliação do caixa. Ao salvar, o valor atualizado será aplicado agora; excluí-la não altera o saldo da conta.': 'A compra debita valor e taxas da conta escolhida. Vendas e proventos creditam o valor líquido. Ao editar ou excluir, o saldo é corrigido junto.'} A moeda da operação deve corresponder à da conta. Não registre a mesma operação também em Lançamentos.</p>
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button className="primary" type="submit">Salvar operação</button></div>
  </form></dialog>;
}

function InvestmentPortabilityForm({positions,accounts,onClose,onSave}:{positions:InvestmentPosition[];accounts:FinanceData['accounts'];onClose:()=>void;onSave:(input:{date:string;ticker:string;name:string;quantity:number;fromBroker:string;toBroker:string;fromAccountId?:string;toAccountId?:string;notes?:string})=>void}){
  const available=positions.filter(item=>item.quantity>0);
  const [assetId,setAssetId]=useState(available[0]?.id||'');
  const selected=available.find(item=>item.id===assetId)||available[0];
  const [quantity,setQuantity]=useState(selected?String(selected.quantity).replace('.',','):'');
  const [toBroker,setToBroker]=useState('Nu Invest');
  const [toAccountId,setToAccountId]=useState(()=>accounts.find(account=>!account.archived&&/nu\s*invest/i.test(account.name))?.id||'');
  const [date,setDate]=useState(today());
  const [notes,setNotes]=useState('');
  const [error,setError]=useState('');
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setError('');try{if(!selected)throw new Error('Não há ativos disponíveis para transferir.');onSave({date,ticker:selected.ticker,name:selected.name,quantity:numberValue(quantity),fromBroker:selected.broker,toBroker:toBroker.trim(),fromAccountId:selected.accountId,toAccountId:toAccountId||undefined,notes});}catch(reason){setError(reason instanceof Error?reason.message:'Confira os dados da portabilidade.');}}
  return <dialog open className="investment-dialog" aria-labelledby="investment-portability-title"><form onSubmit={submit}>
    <div className="investment-dialog-head"><div><span className="eyebrow">TRANSFERÊNCIA DE CUSTÓDIA</span><h3 id="investment-portability-title">Portabilidade de ativos</h3></div><button type="button" className="capture" aria-label="Fechar" onClick={onClose}><X size={18}/></button></div>
    <p className="investment-form-note">Registre a saída de uma corretora e a entrada na outra. A quantidade e o custo histórico são preservados; esta ação não movimenta dinheiro nem envia instruções às corretoras.</p>
    {available.length?<>
      <label>Ativo e corretora de origem<select aria-label="Ativo e corretora de origem" value={selected?.id||''} onChange={event=>{setAssetId(event.target.value);const item=available.find(position=>position.id===event.target.value);if(item)setQuantity(String(item.quantity).replace('.',','));}}>{available.map(item=><option key={item.id} value={item.id}>{item.ticker} · {item.broker} · {item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})} un.</option>)}</select></label>
      <div className="investment-form-grid"><label>Quantidade transferida<input aria-label="Quantidade transferida" required inputMode="decimal" value={quantity} onChange={event=>setQuantity(event.target.value.replace(/[^\d,.]/g,''))}/></label><label>Data da transferência<input aria-label="Data da transferência" required type="date" min={undefined} value={date} onChange={event=>setDate(event.target.value)}/></label></div>
      <div className="investment-form-grid"><label>Corretora de destino<input aria-label="Corretora de destino" required maxLength={100} value={toBroker} onChange={event=>setToBroker(event.target.value)}/></label><label>Conta de destino (opcional)<select aria-label="Conta de destino" value={toAccountId} onChange={event=>setToAccountId(event.target.value)}><option value="">Sem vínculo de conta</option>{accounts.filter(account=>!account.archived).map(account=><option key={account.id} value={account.id}>{account.name} · {account.currency}</option>)}</select></label></div>
      <label>Observação (opcional)<input maxLength={200} value={notes} onChange={event=>setNotes(event.target.value)} placeholder="Ex.: protocolo da Rico"/></label>
    </>:<p className="finance-empty">Não há posições registradas para transferir.</p>}
    {error&&<p className="investment-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button className="primary" type="submit" disabled={!available.length}>Registrar portabilidade</button></div>
  </form></dialog>;
}

function ManualQuoteForm({position,onClose,onSave}:{position:InvestmentPosition;onClose:()=>void;onSave:(price:number,fxRate?:number)=>void}){
  const [price,setPrice]=useState('');
  const [fx,setFx]=useState(position.quote?.fxRateToBrl?.toLocaleString('pt-BR')||'');
  const [error,setError]=useState('');
  const currency=position.currency==='USD'?'USD':'BRL';
  function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();try{onSave(numberValue(price),currency==='USD'?numberValue(fx):undefined);}catch(reason){setError(reason instanceof Error?reason.message:'Confira os valores informados.');}}
  return <dialog open className="investment-dialog" aria-labelledby="manual-quote-title"><form onSubmit={submit}>
    <div className="investment-dialog-head"><div><span className="eyebrow">COTAÇÃO MANUAL</span><h3 id="manual-quote-title">{position.ticker} · {position.name}</h3></div><button type="button" className="capture" aria-label="Fechar" onClick={onClose}><X size={18}/></button></div>
    <p className="investment-form-note">Informe o preço por unidade na moeda do ativo. O valor ficará marcado como informado manualmente e poderá ser substituído pela próxima atualização automática.</p>
    <label>Cotação por unidade ({currency})<input aria-label="Cotação manual" required autoFocus inputMode="decimal" value={price} onChange={event=>setPrice(event.target.value.replace(/[^\d,.]/g,''))} placeholder={currency==='USD'?'Ex.: 185,50':'Ex.: 42,75'}/></label>
    {currency==='USD'&&<label>Cotação do dólar em reais<input aria-label="Cotação manual do dólar" required inputMode="decimal" value={fx} onChange={event=>setFx(event.target.value.replace(/[^\d,.]/g,''))} placeholder="Ex.: 5,50"/></label>}
    {error&&<p className="investment-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button className="primary" type="submit">Salvar cotação</button></div>
  </form></dialog>;
}

function SingleQuoteRefresh({data,ticker,onChange}:{data:FinanceData;ticker:string;onChange:(data:FinanceData)=>void}){
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
  async function refresh(){if(!supabase){setMessage('Serviço de cotações indisponível.');return;}setBusy(true);setMessage('');try{const response=await supabase.functions.invoke('investment-quotes',{body:{symbols:[ticker]}});if(response.error||!response.data){setMessage('Não foi possível consultar agora. Você pode informar o preço manualmente.');return;}const result=response.data as {quotes?:InvestmentQuote[];unavailable?:string[]};const quote=result.quotes?.find(item=>item.ticker.toUpperCase()===ticker.toUpperCase());if(quote){onChange(mergeInvestmentQuotes(data,[quote]));setMessage('Cotação atualizada pela fonte automática.');}else setMessage(`Sem cotação automática para ${ticker}. Informe o preço manualmente.`);}catch{setMessage('Falha na consulta. Você pode informar o preço manualmente.');}finally{setBusy(false);}}
  return <><button type="button" className="capture investment-asset-action" aria-label={busy?`Consultando cotação de ${ticker}`:`Atualizar cotação de ${ticker}`} title={busy?'Consultando cotação':'Atualizar cotação'} disabled={busy} onClick={()=>void refresh()}><RefreshCw size={17} className={busy?'investment-quote-spin':''}/></button>{message&&<small className="investment-asset-status" role="status">{message}</small>}</>;
}

function OperationRow({item,actions}:{item:InvestmentOperation;actions?:ReactNode}){
  return <article><div className={`investment-operation-mark ${item.kind}`} aria-hidden="true">{item.kind==='compra'?'+':item.kind==='venda'?'−':'↗'}</div><div className="investment-operation-description"><b>{item.ticker} · {item.name}</b><span>{item.kind==='dividendo'?({dividendo:'Dividendo',jcp:'JCP',rendimento:'Rendimento',outro:'Provento'}[item.dividendType||'outro']):item.kind==='compra'?'Compra':'Venda'} · {item.broker}{item.notes?` · ${item.notes}`:''}</span><small>{item.date.split('-').reverse().join('/')} · {item.kind!=='dividendo'?`${item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})} un. · `:''}{item.currency} · equivalente em reais</small></div><strong><MoneyValue cents={investmentOperationBrl(item)}/></strong>{actions&&<div className="investment-operation-actions">{actions}</div>}</article>;
}

export function InvestmentsScreen({ data,onChange }: Props) {
  const [clockNow,setClockNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setClockNow(Date.now()),60_000);return()=>window.clearInterval(timer);},[]);
  const [showTax, setShowTax] = useState(false);
  const [editing,setEditing]=useState<InvestmentOperation|undefined>();
  const [deleteTarget,setDeleteTarget]=useState<InvestmentOperation>();
  const [deleteError,setDeleteError]=useState('');
  const [formOpen,setFormOpen]=useState(false);
  const [portabilityOpen,setPortabilityOpen]=useState(false);
  const [manualQuote,setManualQuote]=useState<InvestmentPosition>();
  const [filter,setFilter]=useState<'todas'|'compra'|'venda'|'dividendo'>('todas');
  const [startDate,setStartDate]=useState('');
  const historyDialog=useRef<HTMLDialogElement>(null);
  const [historyAsset,setHistoryAsset]=useState<Pick<InvestmentPosition,'ticker'|'name'>>();
  const [endDate,setEndDate]=useState('');
  const [historySize,setHistorySize]=useState<'20'|'all'>('20');
  const brokerPositions=investmentPositions(data);
  const replayIssues=investmentReplayIssues(data);
  const positions=[...brokerPositions.reduce((groups,item)=>{
    const key=item.ticker.trim().toLocaleUpperCase('pt-BR');
    const group=groups.get(key);
    if(!group){
      groups.set(key,{...item,brokerCount:1,brokers:new Set([item.broker])});
      return groups;
    }
    group.quantity+=item.quantity;
    group.currentValueBrl+=item.currentValueBrl;
    group.costValueBrl+=item.costValueBrl;
    group.brokers.add(item.broker);
    group.brokerCount=group.brokers.size;
    group.broker=group.brokerCount>1?'Diversas corretoras':item.broker;
    group.accountId=group.brokerCount>1?undefined:group.accountId;
    group.currency=group.currency===item.currency?group.currency:'BRL';
    if(item.quote){
      const incomingFetchedAt=Date.parse(item.quote.fetchedAt);
      const currentFetchedAt=group.quote?Date.parse(group.quote.fetchedAt):NaN;
      if(!group.quote||Number.isFinite(incomingFetchedAt)&&(!Number.isFinite(currentFetchedAt)||incomingFetchedAt>currentFetchedAt))group.quote=item.quote;
    }
    group.costValueNative=undefined;
    return groups;
  },new Map<string,InvestmentPosition&{brokerCount:number;brokers:Set<string>}>()).values()]
    .map(position=>Object.fromEntries(Object.entries(position).filter(([key])=>key!=='brokerCount'&&key!=='brokers')) as InvestmentPosition);
  const total=positions.reduce((n,item)=>n+item.currentValueBrl,0);
  const cost=positions.reduce((n,item)=>n+item.costValueBrl,0);
  const variation=total-cost;
  const variationPercent=cost>0?variation/cost:undefined;
  const operations=data.investmentOperations||[];
  const [thisYear]=useState(()=>String(new Date().getFullYear()));
  const dividends=operations.filter(item=>item.kind==='dividendo');
  const dividendYear=dividends.filter(item=>item.date.startsWith(thisYear)).reduce((sum,item)=>sum+investmentOperationBrl(item),0);
  const dividendTotal=dividends.reduce((sum,item)=>sum+investmentOperationBrl(item),0);
  const investmentCash=data.accounts.filter(account=>!account.archived&&(operations.some(item=>item.accountId===account.id)||(account.isInvestment??(!/nubank/i.test(account.name)&&(/nomad|rico/i.test(account.name)||data.investments?.some(item=>item.accountId===account.id))))));
  const cashBrl=investmentCash.filter(account=>account.currency==='BRL').reduce((sum,account)=>sum+account.balance,0);
  const cashUsd=investmentCash.filter(account=>account.currency==='USD').reduce((sum,account)=>sum+account.balance,0);
  const accountTotals=new Map(data.accounts.filter(account=>brokerPositions.some(item=>item.accountId===account.id)||(data.investmentOperations||[]).some(item=>item.accountId===account.id)).map(account=>[account.id,brokerPositions.filter(item=>item.accountId===account.id).reduce((sum,item)=>sum+item.currentValueBrl,0)]));
  const byType=[...positions.reduce((map,item)=>map.set(item.type,(map.get(item.type)||0)+item.currentValueBrl),new Map<string,number>()).entries()].sort((a,b)=>b[1]-a[1]);
  const insights=positionInsights(positions);
  const dividendHistory=monthlyDividendHistory(operations);
  const maxMonthlyDividend=Math.max(1,...dividendHistory.map(month=>month.cents));
  const portfolioHistory=monthlyPortfolioHistory(data.investmentHistory||[]);
  const historyValues=portfolioHistory.flatMap(point=>[point.valueBrl,point.costBrl]);
  const historyMin=Math.min(...historyValues,0);
  const historyMax=Math.max(...historyValues,1);
  const historySpan=Math.max(1,historyMax-historyMin);
  const chartCoordinates=portfolioHistory.map((point,index)=>({point,x:portfolioHistory.length===1?160:12+index*296/(portfolioHistory.length-1),valueY:106-(point.valueBrl-historyMin)/historySpan*88,costY:106-(point.costBrl-historyMin)/historySpan*88}));
  const historyPath=(key:'valueY'|'costY')=>chartCoordinates.map((point,index)=>`${index?'L':'M'}${point.x.toFixed(1)},${point[key].toFixed(1)}`).join(' ');
  useEffect(()=>{const updated=captureInvestmentHistory(data);if(updated!==data)onChange(updated);},[data,onChange]);
  const invalidPeriod=Boolean(startDate&&endDate&&startDate>endDate);
  const sortedOperations=useMemo(()=>
    [...(data.investmentOperations||[])].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)),
    [data.investmentOperations]
  );
  const historyTicker=historyAsset?.ticker.trim().toLocaleUpperCase('pt-BR');
  const currentAssetPositions=historyTicker
    ?brokerPositions.filter(item=>item.ticker.trim().toLocaleUpperCase('pt-BR')===historyTicker)
    :[];
  const assetOperations=historyTicker
    ?sortedOperations.filter(item=>item.ticker.trim().toLocaleUpperCase('pt-BR')===historyTicker)
    :[];
  const matchingOperations=sortedOperations.filter(item=>
    !invalidPeriod&&(filter==='todas'||item.kind===filter)&&
    (!startDate||item.date>=startDate)&&(!endDate||item.date<=endDate)
  );
  const visibleOperations=historySize==='all'?matchingOperations:matchingOperations.slice(0,20);
  if (showTax) return <InvestmentTaxScreen data={data} onBack={() => setShowTax(false)}/>;
  function save(input:InvestmentOperationInput){onChange(saveInvestmentOperation(data,input));setEditing(undefined);setFormOpen(false);}
  function remove(item:InvestmentOperation){setDeleteTarget(item);setDeleteError('');}
  function confirmRemove(){if(!deleteTarget)return;try{onChange(deleteInvestmentOperation(data,deleteTarget.id));setDeleteTarget(undefined);}catch(error){setDeleteError(error instanceof Error?error.message:'Não foi possível excluir esta operação.');}}
  return <section className="investments-screen" aria-labelledby="investments-title">
    <div className="investments-hero"><div><span className="eyebrow">PATRIMÔNIO · CARTEIRA DE INVESTIMENTOS</span><h2 id="investments-title">Sua carteira, em movimento</h2><p>Posições, operações e proventos reunidos num só lugar.</p></div><div className="investment-hero-action"><BriefcaseBusiness size={34}/><Link className="investment-podcast-link" to="/podcast"><Headphones size={18}/><span><strong>Investimentos em Foco</strong><small>Ouça e leia os episódios</small></span><ArrowUpRight size={16}/></Link><button className="investment-add" onClick={()=>setPortabilityOpen(true)}>Portabilidade</button><button className="investment-add" onClick={()=>{setEditing(undefined);setFormOpen(true);}}><Plus size={17}/>Registrar operação</button></div></div>
    {replayIssues.length>0&&<section className="investment-replay-issues" role="alert" aria-label="Inconsistências na carteira"><strong>Há operações que precisam ser conferidas.</strong><ul>{replayIssues.map((issue,index)=><li key={`${index}-${issue}`}>{issue}</li>)}</ul></section>}
    <div className="reports-cards investment-overview"><article><span><WalletCards size={15}/> Ativos na carteira</span><strong><MoneyValue cents={total}/></strong><small>estimativa em reais · saldo bancário à parte</small></article><article><span><TrendingUp size={15}/> Variação estimada</span><strong className={variation>=0?'':'budget-negative'}><MoneyValue cents={variation}/></strong><small>{variationPercent===undefined?'Percentual indisponível sem custo registrado':<>{new Intl.NumberFormat('pt-BR',{style:'percent',signDisplay:'always',maximumFractionDigits:2}).format(variationPercent)} sobre o custo estimado de <MoneyValue cents={cost}/></>}</small></article><article><span>Proventos em {thisYear}</span><strong><MoneyValue cents={dividendYear}/></strong><small><MoneyValue cents={dividendTotal}/> recebidos no histórico</small></article><article><span><WalletCards size={15}/> Saldo nas contas usadas</span><strong>{investmentCash.some(account=>account.currency==='BRL')?<MoneyValue cents={cashBrl} currency="BRL"/>:'—'}</strong><small>Saldo integral das contas · BRL · {investmentCash.some(account=>account.currency==='USD')?<MoneyValue cents={cashUsd} currency="USD"/>:'—'} USD</small></article></div>
    <InvestmentNewsCard/>
    <div><button className="capture" type="button" onClick={() => setShowTax(true)}>Imposto de Renda</button></div>
    {data.balanceDate&&<p className="investment-baseline">Posições do backup em {data.balanceDate.split('-').reverse().join('/')} · operações posteriores atualizam esta base.</p>}
    {accountTotals.size>0&&<section className="investment-accounts" aria-labelledby="investment-accounts-title">
      <h3 id="investment-accounts-title">Contas usadas nos investimentos</h3>
      <p>O saldo em conta é exibido na moeda da conta.</p>
      <table className="investment-accounts-table">
        <thead><tr><th scope="col">Conta</th><th scope="col">Ativos em reais</th><th scope="col">Saldo em conta</th></tr></thead>
        <tbody>{data.accounts.filter(account=>accountTotals.has(account.id)).map(account=><tr key={account.id}>
          <th scope="row">{account.name}</th>
          <td><MoneyValue cents={accountTotals.get(account.id)||0}/></td>
          <td><MoneyValue cents={account.balance} currency={account.currency}/></td>
        </tr>)}</tbody>
      </table>
    </section>}
    <section className="panel investment-panel investment-history-panel" aria-labelledby="investment-history-title"><div className="finance-section-title"><div><h3 id="investment-history-title">Evolução do patrimônio investido</h3><p>Os pontos são registrados automaticamente quando as posições têm cotações disponíveis.</p></div></div>
      {portfolioHistory.length?<><div className="investment-history-legend"><span><i className="value"/> Valor estimado</span><span><i className="cost"/> Custo registrado</span></div><svg className="investment-history-chart" viewBox="0 0 320 132" role="img" aria-label="Evolução do valor estimado e do custo registrado da carteira"><path d={historyPath('costY')} className="investment-history-cost-line"/><path d={historyPath('valueY')} className="investment-history-value-line"/>{chartCoordinates.map(({point,x,valueY})=><circle key={point.date} cx={x} cy={valueY} r="3.5" className="investment-history-point"><title>{point.date.split('-').reverse().join('/')}</title></circle>)}</svg><div className="investment-history-dates">{chartCoordinates.map(({point})=><small key={point.date}>{point.date.slice(5).replace('-','/')}</small>)}</div><details className="projection-chart-values investment-chart-data"><summary>Ver valores do gráfico</summary><div className="projection-chart-table-wrap"><table><thead><tr><th>Data</th><th>Valor estimado</th><th>Custo registrado</th></tr></thead><tbody>{portfolioHistory.map(point=><tr key={point.date}><th scope="row">{new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(`${point.date}T12:00:00Z`))}</th><td><MoneyValue cents={point.valueBrl}/></td><td><MoneyValue cents={point.costBrl}/></td></tr>)}</tbody></table></div></details><small className="investment-history-note">{portfolioHistory.length===1?'Histórico iniciado; novos pontos serão adicionados conforme as cotações forem atualizadas.':`${portfolioHistory.length} meses registrados · até 12 pontos exibidos`}. Apenas ativos com cotação disponível entram no histórico.</small></>:<p className="finance-empty">O histórico começa assim que todos os ativos tiverem uma cotação disponível. Os dados novos serão registrados automaticamente.</p>}
    </section>
    <section className="investment-insights-grid" aria-label="Indicadores da carteira">
      <section className="panel investment-panel investment-highlights"><div className="finance-section-title"><div><h3>Destaques da carteira</h3><p>Resultado sobre o custo registrado, sem contar proventos.</p></div></div>
        <div className="investment-performance-counts"><div><strong>{insights.profitable}</strong><span>no lucro</span></div><div><strong>{insights.losing}</strong><span>no prejuízo</span></div>{insights.balanced>0&&<div><strong>{insights.balanced}</strong><span>estáveis</span></div>}{insights.withoutCost>0&&<div><strong>{insights.withoutCost}</strong><span>sem custo</span></div>}</div>
        {insights.best&&<div className="investment-highlight-row"><span>Maior alta</span><b>{insights.best.position.ticker}</b><strong className="positive">+{new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:2}).format(insights.best.percent)}</strong><small><MoneyValue cents={insights.best.gain} currency={insights.best.currency}/>{insights.best.includesFx?' · inclui câmbio':''}</small></div>}
        {insights.worst&&insights.worst.position.id!==insights.best?.position.id&&<div className="investment-highlight-row"><span>{insights.worst.percent<0?'Maior queda':'Menor alta'}</span><b>{insights.worst.position.ticker}</b><strong className={insights.worst.percent<0?'negative':'positive'}>{new Intl.NumberFormat('pt-BR',{style:'percent',signDisplay:'always',maximumFractionDigits:2}).format(insights.worst.percent)}</strong><small><MoneyValue cents={insights.worst.gain} currency={insights.worst.currency}/>{insights.worst.includesFx?' · inclui câmbio':''}</small></div>}
        {positions.length===0&&<p className="finance-empty">Registre posições para ver os destaques.</p>}
      </section>
      <section className="panel investment-panel investment-dividend-history"><div className="finance-section-title"><div><h3>Proventos recebidos</h3><p>Histórico dos últimos 12 meses, com base nos lançamentos registrados.</p></div></div>
        {dividends.length?<><div className="investment-dividend-bars" role="img" aria-label="Gráfico mensal de proventos recebidos em reais">{dividendHistory.map(month=><div className="investment-dividend-month" key={month.key} title={month.label}><div className="investment-dividend-track"><i style={{height:`${month.cents?Math.max(5,month.cents/maxMonthlyDividend*100):0}%`}}/></div><small>{month.label}</small></div>)}</div><strong className="investment-dividend-total"><MoneyValue cents={dividendHistory.reduce((sum,month)=>sum+month.cents,0)}/></strong><small className="investment-dividend-caption">total registrado no período</small><details className="projection-chart-values investment-chart-data"><summary>Ver valores do gráfico</summary><div className="projection-chart-table-wrap"><table><thead><tr><th>Mês</th><th>Proventos recebidos</th></tr></thead><tbody>{dividendHistory.map(month=><tr key={month.key}><th scope="row">{month.label} {month.key.slice(0,4)}</th><td><MoneyValue cents={month.cents}/></td></tr>)}</tbody></table></div></details></>:<p className="finance-empty">Os proventos aparecem aqui conforme forem registrados.</p>}
      </section>
    </section>
    <section className="panel investment-panel"><div className="finance-section-title"><div><h3>Posições</h3><p>{positions.length} ativos na carteira · resultado na moeda do investimento quando há custo detalhado</p></div><QuoteUpdater data={data} onChange={onChange}/></div>{positions.length?<div className="investment-list">{positions.map(item=>{const performance=investmentPerformance(item);const native=performance.nativePercent!==undefined;const gain=native?performance.nativeGainLoss!:performance.gainLossBrl;const currency=native?'USD':'BRL';const percent=native?performance.nativePercent:performance.percent;const quoteDate=item.quote?.marketTime&&/^\d{4}-\d{2}-\d{2}$/.test(item.quote.marketTime)?`${item.quote.marketTime}T12:00:00`:item.quote?.marketTime||item.quote?.fetchedAt;const fetchedAt=Date.parse(item.quote?.fetchedAt||"");const staleQuote=Number.isFinite(fetchedAt)&&clockNow-fetchedAt>86400000;const quoteDateLabel=quoteDate&&Number.isFinite(Date.parse(quoteDate))?new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeZone:"America/Sao_Paulo"}).format(new Date(quoteDate)):"";return <article key={item.id}><button type="button" className="card-open-target" aria-label={`Ver histórico de ${item.ticker} · ${item.name}`} aria-haspopup="dialog" onClick={()=>{setHistoryAsset(item);historyDialog.current?.showModal();}}/><div className="investment-main"><b>{item.ticker}</b><span>{item.name} · {item.broker}</span><strong><MoneyValue cents={item.currentValueBrl}/></strong><span className={`investment-performance ${gain>=0?'positive':'negative'}`}>{gain>0?'+':''}<MoneyValue cents={gain} currency={currency}/>{percent===undefined?' · percentual indisponível':` · ${new Intl.NumberFormat('pt-BR',{style:'percent',signDisplay:'always',maximumFractionDigits:2}).format(percent)}${item.currency==='USD'&&!native?' em R$ · inclui câmbio':''}`}</span></div><small>{item.type} · {item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})} {item.quantity===1?'unidade':'unidades'} · custo <MoneyValue cents={item.costValueBrl}/>{item.quote&&<> · cotação <MoneyValue cents={Math.round(item.quote.price*100)} currency={item.quote.currency}/>{item.quote.currency==='USD'?` · USD/BRL ${item.quote.fxRateToBrl?.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:4})}`:''} em {quoteDateLabel}</>}{item.quote?.source==='manual'&&' · informada manualmente'}</small>{staleQuote&&quoteDateLabel&&<small className="investment-quote-stale">Cotação de {quoteDateLabel} · desatualizada</small>}<div className="investment-asset-actions"><SingleQuoteRefresh data={data} ticker={item.ticker} onChange={onChange}/><button type="button" className="capture investment-asset-action" aria-label={`Informar ou editar cotação de ${item.ticker}`} title="Informar ou editar cotação" onClick={()=>setManualQuote(item)}><PencilLine size={17}/></button></div></article>})}</div>:<p className="finance-empty">Nenhum ativo na carteira. Registre uma compra para começar.</p>}</section>
    {byType.length>0&&<section className="panel investment-panel"><div className="finance-section-title"><div><h3>Distribuição por tipo</h3><p>Percentual calculado sobre o valor estimado dos ativos; caixa fica separado.</p></div></div><div className="report-bars">{byType.map(([type,value])=><div className="report-bar-row" key={type}><div><b>{type}</b><span><MoneyValue cents={value}/> · {total?new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1}).format(value/total):'0%'}</span></div><div className="report-bar-track"><i style={{width:`${total?Math.max(2,Math.round(value/total*100)):2}%`}}/></div></div>)}</div></section>}
    <section className="panel investment-panel investment-operations-panel"><div className="finance-section-title"><div><h3>Operações e proventos</h3><p aria-live="polite">{visibleOperations.length} de {matchingOperations.length} operações</p></div><button className="capture" onClick={()=>{setEditing(undefined);setFormOpen(true);}}><Plus size={16}/> Registrar</button></div><div className="investment-filters" aria-label="Filtrar operações">{(['todas','compra','venda','dividendo'] as const).map(value=><button type="button" aria-pressed={filter===value} key={value} onClick={()=>setFilter(value)}>{value==='todas'?'Todas':value==='dividendo'?'Dividendos':value==='compra'?'Compras':'Vendas'}</button>)}</div>
      <div className="investment-history-controls">
        <label>Data inicial<input type="date" value={startDate} onChange={event=>setStartDate(event.target.value)}/></label>
        <label>Data final<input type="date" value={endDate} aria-invalid={invalidPeriod} onChange={event=>setEndDate(event.target.value)}/></label>
        <label>Exibir<select value={historySize} onChange={event=>setHistorySize(event.target.value==='all'?'all':'20')}>
          <option value="20">Últimas 20</option>
          <option value="all">Todas as operações</option>
        </select></label>
        <button type="button" className="capture" disabled={filter==='todas'&&!startDate&&!endDate} onClick={()=>{setFilter('todas');setStartDate('');setEndDate('');}}>Limpar filtros</button>
      </div>
      {invalidPeriod?<p className="finance-empty" role="alert">A data final deve ser igual ou posterior à inicial.</p>:visibleOperations.length?<div className="investment-operation-list">{visibleOperations.map(item=><OperationRow key={item.id} item={item} actions={<>
        <button className="capture" aria-label={`Editar operação ${item.ticker}`} onClick={()=>{setEditing(item);setFormOpen(true);}}>Editar</button>
        <button className="capture entry-delete" aria-label={`Excluir operação ${item.ticker}`} onClick={()=>remove(item)}>Excluir</button>
      </>}/>)}</div>:<p className="finance-empty">{operations.length?'Nenhuma operação neste filtro.':'Suas compras, vendas e dividendos aparecem aqui depois de registrados.'}</p>}
    </section>
    {!!data.investmentTransfers?.length&&<section className="panel investment-panel investment-operations-panel"><div className="finance-section-title"><div><h3>Portabilidades de ativos</h3><p>Transferências de custódia registradas, sem impacto no caixa.</p></div></div><div className="investment-operation-list">{[...data.investmentTransfers].sort((a,b)=>b.date.localeCompare(a.date)).map(item=><article key={item.id}><div className="investment-operation-mark dividendo" aria-hidden="true">⇄</div><div className="investment-operation-description"><b>{item.ticker} · {item.name}</b><span>{item.fromBroker} → {item.toBroker}{item.notes?` · ${item.notes}`:''}</span><small>{item.date.split('-').reverse().join('/')} · {item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})} un. · custódia</small></div><strong aria-label="Sem movimentação financeira">—</strong></article>)}</div></section>}
    <dialog ref={historyDialog} className="investment-history-dialog" aria-labelledby="investment-asset-history-title">
      <header className="investment-dialog-head">
        <div>
          <p className="eyebrow">Histórico do ativo</p>
          <h3 id="investment-asset-history-title">{historyAsset?.ticker} · {historyAsset?.name}</h3>
        </div>
        <button type="button" className="capture" aria-label="Fechar histórico" onClick={()=>historyDialog.current?.close()}><X size={18}/></button>
      </header>
      {currentAssetPositions.length>0&&<section className="investment-opening-position" aria-label="Posição atual por corretora">
        <h4>Posição atual por corretora</h4>
        <table className="investment-accounts-table">
          <thead><tr><th scope="col">Corretora</th><th scope="col">Quantidade</th><th scope="col">Custo em reais</th></tr></thead>
          <tbody>{currentAssetPositions.map(item=><tr key={item.id}>
            <th scope="row">{item.broker}</th>
            <td>{item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:8})}</td>
            <td><MoneyValue cents={item.costValueBrl}/></td>
          </tr>)}</tbody>
        </table>
      </section>}
      {assetOperations.length>0
        ?<div className="investment-operation-list investment-asset-history-list">{assetOperations.map(item=><OperationRow key={item.id} item={item}/>)}</div>
        :<p className="finance-empty">Nenhuma operação registrada para este ativo.</p>}
    </dialog>
    {formOpen&&<OperationForm key={editing?.id||'new'} data={data} operation={editing} onClose={()=>{setEditing(undefined);setFormOpen(false);}} onSave={save}/>}
    {portabilityOpen&&<InvestmentPortabilityForm positions={brokerPositions} accounts={data.accounts} onClose={()=>setPortabilityOpen(false)} onSave={input=>{onChange(saveInvestmentTransfer(data,input));setPortabilityOpen(false);}}/>}
    {manualQuote&&<ManualQuoteForm key={`${manualQuote.ticker}-${manualQuote.quote?.fetchedAt||'new'}`} position={manualQuote} onClose={()=>setManualQuote(undefined)} onSave={(price,fx)=>{onChange(saveManualInvestmentQuote(data,manualQuote.ticker,price,fx));setManualQuote(undefined);}}/>}
    {deleteTarget&&<dialog open className="investment-dialog" aria-labelledby="investment-delete-title"><section><div className="investment-dialog-head"><div><span className="eyebrow">OPERAÇÕES</span><h3 id="investment-delete-title">Excluir operação?</h3></div><button type="button" className="capture" aria-label="Fechar confirmação" onClick={()=>setDeleteTarget(undefined)}><X size={18}/></button></div><p>Excluir {deleteTarget.ticker} de {deleteTarget.date.split('-').reverse().join('/')}? {deleteTarget.cashApplied===true?'O efeito no saldo da conta será revertido.':'O saldo da conta não será alterado.'}</p>{deleteError&&<p role="alert" className="investment-error">{deleteError}</p>}<div className="entry-actions"><button type="button" className="primary" onClick={confirmRemove}>Excluir operação</button><button type="button" className="capture" onClick={()=>setDeleteTarget(undefined)}>Cancelar</button></div></section></dialog>}
    <p className="reports-note">As cotações são atualizadas pelo digest automático e, quando necessário, pelo botão “Atualizar cotações” ou pelos controles de cada ativo. Ativos em dólar mantêm o último valor registrado até nova consulta. O ganho ou a perda compara o valor estimado ao custo registrado; não representa a oscilação do dia. O TUUDO não envia ordens à corretora. Operações anteriores ao saldo-base do backup não são aceitas para evitar duplicidade.</p>
  </section>;
}
