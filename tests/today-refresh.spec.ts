import {expect,test} from '@playwright/test';

test('Today uses an aligned grid, real task progress and the approved default theme',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  await page.setViewportSize({width:1440,height:1100});
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.getByRole('heading',{name:'Seu dia, em equilíbrio.'})).toBeVisible();
  await expect(page.getByRole('progressbar',{name:'33% das tarefas concluídas'})).toBeVisible();
  await page.getByRole('button',{name:'Reservar um tempo para ler',exact:true}).click();
  await expect(page.getByRole('progressbar',{name:'67% das tarefas concluídas'})).toBeVisible();
  await expect(page.getByText('Nenhum saldo registrado em Finanças.')).toBeVisible();
  await expect(page.getByText('R$ 12.480,00')).toHaveCount(0);
  await expect(page.locator('.today-grid .today-movement')).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Seu movimento'})).toBeVisible();
  await expect(page.getByText('Comece no seu ritmo.')).toBeVisible();
  await expect(page.getByRole('link',{name:'Abrir Treinos'})).toBeVisible();
  const positions=await page.locator('.day-overview>div,.today-grid>section').evaluateAll(elements=>elements.map(element=>{const rect=element.getBoundingClientRect();return {x:rect.x,y:rect.y,width:rect.width,height:rect.height}}));
  for(let i=0;i<positions.length;i+=2){expect(positions[i].width).toBeCloseTo(positions[i+1].width,0);expect(positions[i].y).toBeCloseTo(positions[i+1].y,0);expect(positions[i].height).toBeCloseTo(positions[i+1].height,0);expect(positions[i].x).toBeLessThan(positions[i+1].x)}
  for(const width of [1024,390,360]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
});

test('the Today movement card links into the workout overview',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  await page.goto('/');
  await page.getByRole('link',{name:'Abrir Treinos'}).click();
  await expect(page).toHaveURL(/\/treinos/);
  await expect(page.getByRole('heading',{name:'Treinos',exact:true})).toBeVisible();
});

test('Today keeps empty tasks truthful and respects an existing light preference',async({page})=>{
  await page.addInitScript(()=>{
    sessionStorage.setItem('tuudo.demo','true');
    localStorage.setItem('tuudo.ui-preferences.v1',JSON.stringify({theme:'light',hideValues:false,appearanceVersion:2}));
    localStorage.setItem('tuudo.demo.tasks.v1','[]');
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(page.getByRole('progressbar',{name:'0% das tarefas concluídas'})).toBeVisible();
  await page.getByRole('button',{name:'Adicionar tarefa',exact:true}).click();
  await page.getByLabel('Sua tarefa ou ideia').fill('Primeiro passo');
  await page.getByRole('button',{name:'Guardar ideia',exact:true}).click();
  await expect(page.getByRole('progressbar',{name:'0% das tarefas concluídas'})).toBeVisible();
  await page.getByRole('button',{name:'Primeiro passo',exact:true}).click();
  await expect(page.getByRole('progressbar',{name:'100% das tarefas concluídas'})).toBeVisible();
});

test('the approved dark appearance migrates legacy light settings once and preserves privacy',async({page})=>{
  await page.addInitScript(()=>{
    sessionStorage.setItem('tuudo.demo','true');
    if(!localStorage.getItem('tuudo.ui-preferences.v1'))localStorage.setItem('tuudo.ui-preferences.v1',JSON.stringify({theme:'light',hideValues:true}));
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.getByRole('button',{name:'Mostrar valores',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('tuudo.ui-preferences.v1')!))).toMatchObject({theme:'dark',hideValues:true,accent:'teal',appearanceVersion:4});
  await page.getByRole('button',{name:'Alternar tema',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(page.getByRole('button',{name:'Mostrar valores',exact:true})).toBeVisible();
});

test('signed-in Today renders the existing account balance and does not copy mock-up data',async({page})=>{
  await page.addInitScript(()=>{
    const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));
  });
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/tasks**',route=>route.fulfill({json:[{id:'task-1',title:'Tarefa da conta',done:true,version:1},{id:'task-2',title:'Próximo passo da conta',done:false,version:1}]}));
  await page.route('**/rest/v1/finance_snapshots**',route=>route.fulfill({json:{state:{accounts:[{currency:'BRL',balance:354321},{currency:'USD',balance:90000},{currency:'BRL',balance:10000}]}}}));
  await page.route('**/functions/v1/google-calendar',route=>route.fulfill({json:{connected:false}}));
  await page.route('https://accounts.google.com/**',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto('/');
  await expect(page.getByRole('img',{name:'1 de 2 tarefas concluídas, 50%'})).toBeVisible();
  await expect(page.locator('.today-finance .amount')).toHaveText('R$ 3.643,21');
  await expect(page.getByText('Revisão do projeto',{exact:true})).toHaveCount(0);
  await expect(page.getByText('2h 30',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Ocultar valores',exact:true}).click();
  await expect(page.locator('.today-finance .amount')).toHaveText('••••••');
});
