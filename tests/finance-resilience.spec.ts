import { test, expect, type Page } from '@playwright/test';
import { demoFinance } from './fixtures/finance';

const userId='77777777-7777-4777-8777-777777777777';
async function mockAccount(page:Page){
  await page.addInitScript(id=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
  },userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>new URL(route.request().url()).pathname.startsWith('/auth/v1/')?route.fulfill({json:[]}):route.fallback());
}

test('retains a financial entry across navigation while saving fails',async({page})=>{
  await mockAccount(page);
  let state=demoFinance,stamp='2026-11-20T10:00:00.000Z';
  let acceptWrite=false;
  await page.route('**/rest/v1/finance_snapshots*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state,updated_at:stamp}});
    if(!acceptWrite)return route.fulfill({status:503,json:{message:'Server unavailable'}});
    state=route.request().postDataJSON().state;stamp='2026-11-20T10:01:00.000Z';
    return route.fulfill({json:[{updated_at:stamp}]});
  });
  await page.goto('/financas?view=entries');
  await page.getByRole('button',{name:'Novo lançamento',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Novo lançamento'});
  await dialog.getByLabel('Descrição',{exact:true}).fill('Despesa preservada');
  await dialog.getByLabel('Valor',{exact:true}).fill('1000');
  await dialog.getByRole('button',{name:'Salvar lançamento'}).click();
  await expect(page.getByRole('heading',{name:'Despesa preservada'})).toBeVisible();
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Treinos',exact:true}).click();
  await expect(page).toHaveURL(/treinos/);
  await page.goto('/financas?view=entries');
  await expect(page.getByRole('heading',{name:'Despesa preservada'})).toBeVisible();
  await expect(page.getByRole('alert').filter({hasText:'Não foi possível salvar as alterações'})).toBeVisible();
  acceptWrite=true;
  await page.getByRole('button',{name:'Tentar novamente'}).click();
  await expect.poll(()=>state.movements.filter(item=>item.title==='Despesa preservada').length).toBe(1);
  expect(await page.evaluate(id=>localStorage.getItem('tuudo.finance.pending.v1.'+id),userId)).toBeNull();
});

test('finance read times out and can be retried in place',async({page})=>{
  await mockAccount(page);
  let ready=false;
  await page.route('**/rest/v1/finance_snapshots*',route=>ready?route.fulfill({json:{state:demoFinance}}):new Promise(()=>{}));
  await page.goto('/financas');
  await expect(page.getByText('Carregando seus dados financeiros…')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Não foi possível carregar seus dados financeiros'})).toBeVisible({timeout:12000});
  ready=true;
  await page.getByRole('button',{name:'Tentar novamente'}).click();
  await expect(page.getByRole('heading',{name:'Saldo projetado no fim do mês'})).toBeVisible();
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:844});
    for(const name of ['Mês anterior','Próximo mês']){
      const bounds=await page.getByRole('button',{name}).boundingBox();
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`largura de ${width}px`).toBeLessThanOrEqual(0);
  }
});

test('finance detects a concurrent account update and requires an explicit version choice',async({page})=>{
  await mockAccount(page);
  const userId='77777777-7777-4777-8777-777777777777';
  const oldStamp='2026-11-20T10:00:00.000Z',newStamp='2026-11-20T10:05:00.000Z';
  let state=structuredClone(demoFinance),stamp=oldStamp;
  await page.route('**/rest/v1/finance_snapshots*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state,updated_at:stamp}});
    const matchesOld=new URL(route.request().url()).searchParams.get('updated_at')==='eq.'+oldStamp;
    if(matchesOld)return route.fulfill({json:[]});
    return route.fulfill({status:500,json:{message:'unexpected write'} });
  });
  await page.goto('/financas?view=entries');
  await page.getByRole('button',{name:'Novo lançamento',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Novo lançamento'});
  await dialog.getByLabel('Descrição',{exact:true}).fill('Rascunho deste aparelho');
  await dialog.getByLabel('Valor',{exact:true}).fill('25');
  state={...state,movements:[...state.movements,{id:'concurrent-entry',accountId:state.accounts[0].id,category:'Outros',title:'Registro do outro aparelho',date:'2026-12-02',cents:100,type:'despesa',status:'pago'}]};
  stamp=newStamp;
  await dialog.getByRole('button',{name:'Salvar lançamento'}).click();
  await expect(page.getByRole('heading',{name:'Rascunho deste aparelho'})).toBeVisible();
  await expect(page.getByRole('alert').filter({hasText:'A conta foi alterada em outro aparelho'})).toBeVisible();
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('tuudo.finance.pending.v1.'+id)!).state.movements.some((item:{title:string})=>item.title==='Rascunho deste aparelho'),userId)).toBe(true);
  await page.getByRole('button',{name:'Usar versão da conta'}).click();
  await expect(page.getByRole('heading',{name:'Registro do outro aparelho'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Rascunho deste aparelho'})).toHaveCount(0);
});

test('queues category budgets and budget preferences offline and synchronizes them on reconnect',async({page,context})=>{
  await mockAccount(page);
  await page.route('**/rest/v1/finance_snapshots*',route=>route.request().method()==='GET'?route.fulfill({json:{state:demoFinance,updated_at:'2026-11-20T10:00:00.000Z'}}):route.fulfill({json:[]}));
  let budgetWrites=0,preferenceWrites=0;
  await page.route('**/rest/v1/category_budgets*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:[]});
    budgetWrites++;
    return route.fulfill({json:[route.request().postDataJSON()]});
  });
  await page.route('**/rest/v1/finance_notification_preferences*',route=>route.request().method()==='GET'
    ?route.fulfill({json:{user_id:userId,days_ahead:14,excluded_account_ids:[],excluded_card_ids:[],budget_alerts_enabled:false,budget_alert_threshold:80}})
    : (preferenceWrites++,route.fulfill({json:[route.request().postDataJSON()]})));
  await page.goto('/financas?view=budget');
  await expect(page.getByRole('heading',{name:'Limites por categoria'})).toBeVisible();
  await expect(page.getByText('Carregando seus limites…')).toHaveCount(0);
  await context.setOffline(true);
  await page.getByLabel('Nova categoria').fill('Offline teste');
  await page.getByRole('button',{name:'Adicionar categoria'}).click();
  await page.getByRole('button',{name:'Editar limite de Offline teste'}).click();
  await page.getByRole('textbox',{name:'Limite de Offline teste'}).fill('125,00');
  await page.getByRole('button',{name:'Salvar limite de Offline teste'}).click();
  await page.getByRole('checkbox').check();
  const pending=await page.evaluate(id=>JSON.parse(localStorage.getItem(`tuudo.finance.pending-writes.v1.${id}`)||'[]'),userId);
  expect(pending.map((write:{table:string})=>write.table).sort()).toEqual(['category_budgets','finance_notification_preferences']);
  expect(pending.find((write:{table:string})=>write.table==='category_budgets').payload.limit_cents).toBe(12500);
  await context.setOffline(false);
  await expect.poll(()=>budgetWrites).toBeGreaterThan(0);
  await expect.poll(()=>preferenceWrites).toBeGreaterThan(0);
  await expect.poll(()=>page.evaluate(id=>localStorage.getItem(`tuudo.finance.pending-writes.v1.${id}`),userId)).toBeNull();
});

test('paginates the finance ledger in shared 20 row increments',async({page})=>{
  await mockAccount(page);
  const state={...demoFinance,movements:Array.from({length:25},(_,index)=>({id:`entry-${index}`,title:`Movimentação ${index+1}`,date:'2026-12-02',cents:1000,category:'Outros',type:'despesa' as const,status:'pago' as const,accountId:demoFinance.accounts[0].id}))};
  await page.route('**/rest/v1/finance_snapshots*',route=>route.request().method()==='GET'?route.fulfill({json:{state,updated_at:'2026-11-20T10:00:00.000Z'}}):route.fulfill({json:[]}));
  await page.goto('/financas?view=entries');
  await expect(page.locator('.entry-row')).toHaveCount(20);
  await page.getByRole('button',{name:'Carregar mais lançamentos (5)'}).click();
  await expect(page.locator('.entry-row')).toHaveCount(25);
  for(const width of [360,1920]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('paginates summary movements and card purchases in shared 20 row increments',async({page})=>{
  await mockAccount(page);
  const state={...demoFinance,
    movements:Array.from({length:25},(_,index)=>({id:`summary-${index}`,title:`Resumo ${index+1}`,date:'2026-12-02',cents:1000,category:'Outros',type:'despesa' as const,status:'pago' as const,accountId:demoFinance.accounts[0].id})),
    charges:Array.from({length:25},(_,index)=>({id:`charge-${index}`,cardId:'card-a',title:`Compra ${index+1}`,date:'2026-12-02',month:'2026-12',category:'Outros',installment:1,installments:1,cents:1000,status:'aberta' as const})),
  };
  await page.route('**/rest/v1/finance_snapshots*',route=>route.request().method()==='GET'?route.fulfill({json:{state,updated_at:'2026-11-20T10:00:00.000Z'}}):route.fulfill({json:[]}));
  await page.goto('/financas?view=summary&month=2026-12');
  const movements=page.locator('section[aria-labelledby="account-ledger-title"] .finance-movement');
  await expect(movements).toHaveCount(20);
  await page.getByRole('button',{name:'Carregar mais movimentações (5)'}).click();
  await expect(movements).toHaveCount(25);
  await page.goto('/financas?view=cards&month=2026-12');
  const purchases=page.locator('.finance-ledger .finance-movement');
  await expect(purchases).toHaveCount(20);
  await page.getByRole('button',{name:'Carregar mais compras (5)'}).click();
  await expect(purchases).toHaveCount(25);
});
