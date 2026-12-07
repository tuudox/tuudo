import {useEffect,useRef,useState} from 'react';
import {money,type FinanceData} from './finance-data';
import {saveAccount,removeAccount,saveCard,removeCard} from './account-actions';
import {maskAmount,readAmount} from './entry-actions';
import { MoneyValue } from './MoneyValue';
import { useUiPreferences } from '../../preferences/ui-preferences';

export function AccountManagement({data,onChange}:{data:FinanceData;onChange:(d:FinanceData)=>void}){
  const {hideValues}=useUiPreferences();
  const [kind,setKind]=useState<'account'|'card'>('account');
  const [editing,setEditing]=useState<string|null>(null);
  const [show,setShow]=useState(false);
  const editor=useRef<HTMLElement>(null);
  const [openRevision,setOpenRevision]=useState(0);
  useEffect(()=>{
    if(!show)return;
    const target=editor.current;
    if(!target)return;
    const frame=requestAnimationFrame(()=>{
      target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
      target.focus({preventScroll:true});
    });
    return()=>cancelAnimationFrame(frame);
  },[show,openRevision]);
  const [amount,setAmount]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [deleting,setDeleting]=useState<{kind:'account'|'card';id:string;name:string}|null>(null);
  const account=kind==='account'?data.accounts.find(a=>a.id===editing):undefined;
  const card=kind==='card'?data.cards.find(c=>c.id===editing):undefined;
  function open(next:'account'|'card',id:string|null){setKind(next);setEditing(id);setShow(true);setOpenRevision(v=>v+1);setError('');setDeleting(null);setAmount(maskAmount(String(next==='card'?(data.cards.find(c=>c.id===id)?.limit||0):(data.accounts.find(a=>a.id===id)?.balance||0))));}
  function change(run:()=>FinanceData,message:string){try{onChange(run());setError('');setNotice(message);setDeleting(null);}catch(err){setError(err instanceof Error?err.message:'Confira os dados.');}}
  return <div className="account-management"><div className="finance-section-title"><div><span className="eyebrow">SEU CADASTRO FINANCEIRO</span><h2>Cadastros</h2><p>Gerencie suas contas e cartões. Defina de onde saem as faturas. Você pode trocar a conta ao pagar uma fatura específica.</p></div><div className="entry-actions"><button className="capture" onClick={()=>open('account',null)}>Nova conta</button><button className="capture" onClick={()=>open('card',null)}>Novo cartão</button></div></div>
    <p className="entry-notice">Arquivar uma conta ou desativar um cartão preserva saldos e histórico. A exclusão está disponível apenas sem saldo nem vínculos.</p>
    {show&&<section ref={editor} tabIndex={-1} aria-labelledby="management-editor-title" className="panel management-editor"><form key={kind+(editing||'new')} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{
      const id=editing||crypto.randomUUID();
      const next=kind==='account'?saveAccount(data,{id,name:String(f.get('name')),currency:account?.currency||String(f.get('currency')),balance:account?.balance??(amount&&amount!=='0,00'?readAmount(amount):0),isInvestment:f.get('isInvestment')==='on'}):saveCard(data,{id,name:String(f.get('name')),bank:String(f.get('bank')||''),limit:amount&&amount!=='0,00'?readAmount(amount):0,closingDay:Number(f.get('closing')),dueDay:Number(f.get('due')),active:card?.active??true,defaultAccountId:String(f.get('defaultAccount')||'')||undefined});
      onChange(next);setShow(false);setError('');setNotice('Cadastro atualizado.');
    }catch(err){setError(err instanceof Error?err.message:'Confira os dados.');}}}><h3 id="management-editor-title">{editing?'Editar':'Cadastrar'} {kind==='account'?'conta':'cartão'}</h3><div className="entry-form-grid"><label>Nome<input name="name" required maxLength={100} defaultValue={account?.name||card?.name}/></label>{kind==='account'?<><label>Moeda<select name="currency" defaultValue={account?.currency||'BRL'} disabled={!!account}><option value="BRL">Real · BRL</option><option value="USD">Dólar · USD</option></select></label><label>Saldo inicial<input aria-label={account&&hideValues?"Valor oculto":"Saldo inicial"} inputMode="numeric" disabled={!!account} value={account?money(account.balance,account.currency):amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));}catch{setError('Valor acima do limite.');}}}/></label><label className="entry-checkbox"><input type="checkbox" name="isInvestment" defaultChecked={account?.isInvestment??(/nomad|rico/i.test(account?.name||""))}/> Conta de investimento</label></>:<><label>Banco<input name="bank" maxLength={100} defaultValue={card?.bank}/></label><label>Limite cadastrado<input inputMode="numeric" value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));}catch{setError('Valor acima do limite.');}}}/></label><label>Dia do fechamento<input name="closing" type="number" min="1" max="31" required defaultValue={card?.closingDay||20}/></label><label>Dia do vencimento<input name="due" type="number" min="1" max="31" required defaultValue={card?.dueDay||28}/></label><label>Conta padrão da fatura<select name="defaultAccount" aria-label="Conta padrão da fatura" defaultValue={card?.defaultAccountId||''}><option value="">Escolher ao pagar</option>{data.accounts.filter(a=>a.currency==='BRL'&&(!a.archived||a.id===card?.defaultAccountId)).map(a=><option key={a.id} value={a.id}>{a.name}{a.archived?' · arquivada':''}</option>)}</select></label></>}</div>{account&&<p className="entry-notice">Saldo e moeda preservados. Use Lançamentos para movimentar o dinheiro desta conta.</p>}<div className="entry-actions"><button className="primary" type="submit">Salvar cadastro</button><button className="capture" type="button" onClick={()=>{setShow(false);setError('');}}>Cancelar</button></div></form></section>}
    {error&&<p role="alert" className="form-error">{error}</p>}<p role="status" className="entry-feedback">{notice}</p>
    {deleting&&<section className="panel management-editor" aria-label="Confirmar exclusão"><p>Excluir {deleting.name}? Contas com saldo ou histórico e cartões com vínculos serão preservados.</p><div className="entry-actions"><button className="capture" onClick={()=>change(()=>deleting.kind==='account'?removeAccount(data,deleting.id):removeCard(data,deleting.id),'Cadastro excluído.')}>Confirmar exclusão</button><button className="capture" onClick={()=>setDeleting(null)}>Cancelar exclusão</button></div></section>}
    <section aria-label="Cadastro de contas"><h3>Suas contas</h3>{data.accounts.map(a=><article className="management-row" key={a.id}><div><h4>{a.name}</h4><p>{a.currency} · <MoneyValue cents={a.balance} currency={a.currency} />{a.isInvestment?' · Investimento':''}{a.archived?' · Arquivada':''}</p></div><div className="entry-actions"><button className="capture" aria-label={'Editar conta '+a.name} onClick={()=>open('account',a.id)}>Editar</button><button className="capture" onClick={()=>change(()=>({...data,edited:true,accounts:data.accounts.map(x=>x.id===a.id?{...x,archived:!x.archived}:x)}),a.archived?'Conta reativada.':'Conta arquivada. Histórico preservado.')}>{a.archived?'Reativar':'Arquivar'}</button><button className="capture" aria-label={'Excluir conta '+a.name} onClick={()=>{setDeleting({kind:'account',id:a.id,name:a.name});setError('');}}>Excluir</button></div></article>)}</section>
    <section aria-label="Cadastro de cartões"><h3>Seus cartões</h3>{data.cards.map(c=><article className="management-row" key={c.id}><div><h4>{c.name}{!c.active?' · Inativo':''}</h4><p>Conta padrão: {data.accounts.find(a=>a.id===c.defaultAccountId)?.name||'Escolher ao pagar'}</p><p>Fecha dia {c.closingDay} · vence dia {c.dueDay}</p></div><div className="entry-actions"><button className="capture" aria-label={'Editar cartão '+c.name} onClick={()=>open('card',c.id)}>Editar</button><button className="capture" onClick={()=>change(()=>({...data,edited:true,cards:data.cards.map(x=>x.id===c.id?{...x,active:!x.active}:x)}),c.active?'Cartão desativado. Histórico preservado.':'Cartão reativado.')}>{c.active?'Desativar':'Reativar'}</button><button className="capture" aria-label={'Excluir cartão '+c.name} onClick={()=>{setDeleting({kind:'card',id:c.id,name:c.name});setError('');}}>Excluir</button></div></article>)}</section>
  </div>;
}
