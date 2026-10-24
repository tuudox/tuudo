import {test,expect} from '@playwright/test';
import {createTrainingPlan} from '../src/features/workouts/workout-plan';

for(const conflict of [false,true])test(`account queues offline changes and reconnects${conflict?' with a conflict':''}`,async({page,context})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const userId='11111111-1111-4111-8111-111111111111';
  await page.addInitScript(id=>{const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));},userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  let state=plan;let stamp='2026-10-19T00:00:00.000Z';let updates=0;
  await page.route('**/rest/v1/training_plans*',async route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state,updated_at:stamp}});
    const body=route.request().postDataJSON();state=body.state;stamp=body.updated_at;updates++;
    return route.fulfill({json:[{updated_at:stamp}]});
  });
  await page.goto('/treinos?view=legacy');
  await expect(page.getByRole('button',{name:'Iniciar Treino A',exact:true})).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button',{name:'Iniciar Treino A',exact:true}).click();
  await expect(page.locator('.workout-player')).toBeVisible();
  expect(updates).toBe(0);
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem(`tuudo.training.offline.v1.${id}`)!).dirty,userId)).toBe(true);
  if(conflict){state={...state,split:'Versão alterada em outro aparelho'};stamp='2026-10-20T00:00:00.000Z';}
  await context.setOffline(false);
  if(conflict){await expect(page.getByRole('heading',{name:'Resolver sincronização'})).toBeVisible();expect(updates).toBe(0);await page.getByRole('button',{name:'Manter versão deste aparelho'}).click();}
  await expect.poll(()=>updates).toBe(1);
  await expect(page.locator('.workout-status')).toContainText('sincronizado');
  expect(state.sessions).toHaveLength(1);
});

test('exercise controls remain responsive while an online save is stalled',async({page})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const userId='44444444-4444-4444-8444-444444444444';
  await page.addInitScript(id=>{const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));},userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/training_plans*',route=>route.request().method()==='GET'?route.fulfill({json:{state:plan,updated_at:'2026-10-23T09:00:00.000Z'}}):new Promise(()=>{}));
  await page.goto('/treinos?view=legacy');
  await page.getByRole('button',{name:'Iniciar Treino A',exact:true}).click();
  const player=page.locator('.workout-player');
  await expect(player).toBeVisible();
  const form=page.locator('.workout-set-form').first();
  await form.getByLabel('Quantidade').fill('10');
  await form.getByLabel('Carga (kg)').fill('20');
  await form.getByRole('button',{name:'Concluir série 1'}).click();
  await expect(player.locator('.workout-player-rest')).toBeVisible();
  const saved=await page.evaluate(id=>JSON.parse(localStorage.getItem(`tuudo.training.offline.v1.${id}`)!).state,userId);
  expect(saved.sessions[0].sets).toHaveLength(1);
});

test('refreshes the account plan when returning to the app after an external Supabase edit',async({page})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const userId='22222222-2222-4222-8222-222222222222';
  await page.addInitScript(id=>{const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));},userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  let state=plan;
  await page.route('**/rest/v1/training_plans*',route=>route.fulfill({json:{state,updated_at:'2026-10-23T09:00:00.000Z'}}));
  await page.goto('/treinos?view=legacy');
  await expect(page.getByRole('button',{name:'Iniciar Treino A',exact:true})).toBeVisible();
  state={...plan,days:plan.days.map((day,index)=>index===0?{...day,title:'Ficha atualizada no Supabase'}:day)};
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('heading',{name:'Ficha atualizada no Supabase'})).toBeVisible();
});

test('main workout screen exposes a Supabase plan update when the local copy has pending changes',async({page})=>{
  const localPlan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const remotePlan={...localPlan,days:localPlan.days.map((day,index)=>index===0?{...day,title:'Nova ficha da conta'}:day)};
  const userId='33333333-3333-4333-8333-333333333333';
  await page.addInitScript(({id,plan})=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));
    localStorage.setItem(`tuudo.training.offline.v1.${id}`,JSON.stringify({state:plan,base:'2026-10-19T00:00:00.000Z',dirty:true}));
  },{id:userId,plan:localPlan});
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/training_plans*',route=>route.fulfill({json:{state:remotePlan,updated_at:'2026-10-23T09:37:07.368Z'}}));
  await page.goto('/treinos?tab=plan');
  await expect(page.getByRole('heading',{name:'A ficha da sua conta foi atualizada'})).toBeVisible();
  await page.getByRole('button',{name:'Usar versão da conta'}).click();
  await expect(page.getByRole('heading',{name:'Nova ficha da conta'})).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Versão da conta carregada.');
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem(`tuudo.training.offline.v1.${id}`)!).dirty,userId)).toBe(false);
});
