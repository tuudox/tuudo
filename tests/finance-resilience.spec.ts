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
  state={...state,movements:[...state.movements,{id:'concurrent-entry',accountId:state.accounts[0].id,category:'Outros',title:'Registro do outro aparelho',date:'2026-11-20',cents:100,type:'despesa',status:'pago'}]};
  stamp=newStamp;
  await dialog.getByRole('button',{name:'Salvar lançamento'}).click();
  await expect(page.getByRole('heading',{name:'Rascunho deste aparelho'})).toBeVisible();
  await expect(page.getByRole('alert').filter({hasText:'A conta foi alterada em outro aparelho'})).toBeVisible();
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('tuudo.finance.pending.v1.'+id)!).state.movements.some((item:{title:string})=>item.title==='Rascunho deste aparelho'),userId)).toBe(true);
  await page.getByRole('button',{name:'Usar versão da conta'}).click();
  await expect(page.getByRole('heading',{name:'Registro do outro aparelho'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Rascunho deste aparelho'})).toHaveCount(0);
});
