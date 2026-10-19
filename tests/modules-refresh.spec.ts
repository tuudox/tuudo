import {test,expect} from '@playwright/test';

test('financial modules share dark surfaces, keep their real controls and fit desktop and mobile',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    await page.goto('/financas');
    await expect(page.getByRole('heading',{name:'Saldo projetado no fim do mês'})).toBeVisible();
    for(const [name,selector] of [['Resumo e contas','.finance-projection'],['Orçamento','.budget-hero'],['Análises','.reports-hero'],['Patrimônio','.investments-hero'],['Faturas','.cards-invoice-summary'],['Lançamentos','.entries-screen'],['Câmbio','[aria-labelledby="exchange-title"]']] as const){
      if(width<600){await page.locator('.finance-mobile-menu summary').click();await page.locator('.finance-mobile-menu-list').getByRole('button',{name,exact:true}).click()}
      else await page.getByRole('navigation',{name:'Visões financeiras'}).getByRole('button',{name,exact:true}).click();
      await expect(page.locator(selector)).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(!['Lançamentos','Câmbio'].includes(name)){
        const color=await page.locator(selector).evaluate(e=>getComputedStyle(e).backgroundColor);
        const rgb=color.match(/\d+/g)!.slice(0,3).map(Number);expect(Math.max(...rgb)).toBeLessThan(100);
      }
    }
    for(const [route,selector] of [['/agenda','.calendar-panel'],['/treinos','.workout-screen'],['/metas','.goals-empty'],['/assistente','.assistant-module'],['/mais','.more-hub'],['/dados','.app-data-screen']] as const){
      await page.goto(route);await expect(page.locator(selector)).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
  }
  expect(errors).toEqual([]);
});

test('account cards and populated investment and analysis surfaces stay dark',async({page})=>{
  await page.addInitScript(()=>{
    const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));
  });
  const data={imported:true,balanceDate:'2026-10-01',accounts:[{id:'day',name:'Conta de teste',currency:'BRL',balance:100000},{id:'broker',name:'Rico',currency:'BRL',balance:20000}],movements:[],transfers:[],cards:[],charges:[],cardRecurring:[],invoiceLinks:[],investments:[{id:'asset',ticker:'TEST11',name:'Ativo de teste',type:'FII',quantity:10,currency:'BRL',broker:'Rico',accountId:'broker',currentValueBrl:60000,costValueBrl:50000,active:true}],investmentOperations:[],investmentQuotes:[],investmentHistory:[],exchanges:[]};
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({json:{state:data,schema_version:1}}));
  await page.route('**/functions/v1/google-calendar',route=>route.fulfill({json:{connected:false}}));
  await page.route('https://accounts.google.com/**',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.setViewportSize({width:1440,height:1100});
  await page.goto('/financas');
  await expect(page.getByRole('button',{name:'Ver movimentações de Conta de teste'})).toBeVisible();
  const checkDark=async(selector:string)=>{
    for(const element of await page.locator(selector).all()){
      const color=await element.evaluate(e=>getComputedStyle(e).backgroundColor);
      const rgb=color.match(/\d+/g)!.slice(0,3).map(Number);expect(Math.max(...rgb)).toBeLessThan(100);
    }
  };
  await checkDark('.finance-account-grid article');
  const nav=page.getByRole('navigation',{name:'Visões financeiras'});
  await nav.getByRole('button',{name:'Análises',exact:true}).click();
  await expect(page.locator('.reports-projection')).toBeVisible();await checkDark('.reports-projection,.reports-hero');
  await nav.getByRole('button',{name:'Patrimônio',exact:true}).click();
  await expect(page.getByText('TEST11',{exact:true}).first()).toBeVisible();await checkDark('.investments-hero,.investment-list article');
});
