import { test, expect, type Page } from '@playwright/test';
import { demoFinance } from './fixtures/finance';

const userId='77777777-7777-4777-8777-777777777777';
async function mockAccount(page:Page){
  await page.addInitScript(id=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
  },userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
}

test('retains a financial entry across navigation while saving fails',async({page})=>{
  await mockAccount(page);
  let state=demoFinance;
  let acceptWrite=false;
  await page.route('**/rest/v1/finance_snapshots*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state}});
    if(!acceptWrite)return route.fulfill({status:503,json:{message:'Server unavailable'}});
    state=route.request().postDataJSON().state;
    return route.fulfill({status:201});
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
