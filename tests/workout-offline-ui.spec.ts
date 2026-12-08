import {test,expect} from '@playwright/test';
import {createTrainingPlan} from '../src/features/workouts/workout-plan';

for(const conflict of [false,true])test(`account syncs the local workout after finishing${conflict?' and replaces the changed cloud copy':''}`,async({page,context})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const userId='11111111-1111-4111-8111-111111111111';
  await page.addInitScript(id=>{const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));},userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  let state=plan;let stamp='2026-10-19T00:00:00.000Z';let updates=0;
  await page.route('**/rest/v1/training_plans*',async route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state,updated_at:stamp}});
    const expected=new URL(route.request().url()).searchParams.get('updated_at');
    if(expected&&expected!==`eq.${stamp}`)return route.fulfill({json:[]});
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
  if(conflict){state={...state,days:state.days.map((day,index)=>index===0?{...day,title:'Versão alterada em outro aparelho'}:day)};stamp='2026-10-20T00:00:00.000Z';}
  await context.setOffline(false);
  await expect(page.getByRole('heading',{name:'Resolver sincronização'})).toHaveCount(0);
  await expect(page.locator('.workout-player-dock-note')).toContainText('sincroniza ao finalizar');
  expect(updates).toBe(0);
  await page.getByRole('button',{name:'Encerrar treino agora'}).click();
  const finishDialog=page.getByRole('dialog',{name:'Encerrar treino'});
  await finishDialog.getByRole('button',{name:/Encerrar treino/}).click();
  await expect.poll(()=>updates).toBe(1);
  await expect(page).toHaveURL(/tab=progress/);
  expect(state.sessions).toHaveLength(1);
  expect(state.sessions[0].finishedAt).toBeTruthy();
  expect(state.days[0].title).toBe(plan.days[0].title);
});

test('exercise controls remain responsive while cloud sync is deferred during a workout',async({page})=>{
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
  await page.getByRole('button',{name:/Concluir série 1/}).click();
  await expect(player.locator('.workout-player-rest')).toBeVisible();
  await expect(form.getByLabel('Carga (kg)')).toBeEnabled();
  await form.getByLabel('Carga (kg)').fill('22,5');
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

test('main workout screen keeps the device plan and synchronizes it over a changed cloud version',async({page})=>{
  const localPlan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const remotePlan={...localPlan,days:localPlan.days.map((day,index)=>index===0?{...day,title:'Nova ficha da conta'}:day)};
  const userId='33333333-3333-4333-8333-333333333333';
  await page.addInitScript(({id,plan})=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));
    localStorage.setItem(`tuudo.training.offline.v1.${id}`,JSON.stringify({state:plan,base:'2026-10-19T00:00:00.000Z',dirty:true}));
  },{id:userId,plan:localPlan});
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  let cloudState=remotePlan;let updates=0;let stamp='2026-10-23T09:37:07.368Z';
  await page.route('**/rest/v1/training_plans*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state:cloudState,updated_at:stamp}});
    const body=route.request().postDataJSON();cloudState=body.state;stamp=body.updated_at;updates++;
    return route.fulfill({json:[{updated_at:stamp}]});
  });
  await page.goto('/treinos?tab=plan');
  await expect.poll(()=>updates).toBe(1);
  expect(cloudState.days[0].title).toBe(localPlan.days[0].title);
  await expect(page.getByRole('heading',{name:'A ficha da sua conta foi atualizada'})).toHaveCount(0);
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem(`tuudo.training.offline.v1.${id}`)!).dirty,userId)).toBe(false);
});

test('saves an exercise photo to the account when local storage is full',async({page})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const exerciseName='Supino com halteres';
  plan.days[0].exercises[0].name=exerciseName;
  const userId='55555555-5555-4555-8555-555555555555';
  const originalStamp='2026-10-19T00:00:00.000Z';
  let state=plan;
  let stamp=originalStamp;
  await page.addInitScript(id=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));
    const setItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key===`tuudo.training.offline.v1.${id}`&&JSON.parse(value).state.customExercises?.some((item:{imageDataUrl?:string})=>item.imageDataUrl)){
        throw new DOMException('The quota has been exceeded.','QuotaExceededError');
      }
      setItem.call(this,key,value);
    };
  },userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/training_plans*',route=>{
    const request=route.request();
    if(request.method()==='GET')return route.fulfill({json:{state,updated_at:stamp}});
    expect(request.method()).toBe('PATCH');
    expect(new URL(request.url()).searchParams.get('updated_at')).toBe('eq.'+originalStamp);
    const body=request.postDataJSON();
    state=body.state;
    stamp=body.updated_at;
    return route.fulfill({json:[{updated_at:stamp}]});
  });
  await page.goto('/treinos?view=legacy');
  const firstDay=page.locator('.workout-day').first();
  await firstDay.getByText(/Ver os .* exercícios da ficha/).click();
  const exercise=firstDay.locator('.workout-exercise-body').filter({hasText:exerciseName}).first();
  await exercise.getByText('Ver execução e músculos',{exact:true}).click();
  await exercise.getByRole('button',{name:'Adicionar foto e descrição à ficha'}).click();
  await exercise.getByLabel('Adicionar foto de '+exerciseName).setInputFiles('public/exercises/Dumbbell_Bench_Press/0.jpg');
  await expect(exercise.getByRole('img',{name:'Prévia de '+exerciseName})).toBeVisible();
  await exercise.getByRole('button',{name:'Salvar na ficha'}).click();
  await expect(page.locator('.workout-status')).toContainText('sincronizado na conta');
  const photo=state.customExercises?.find(item=>item.id===state.days[0].exercises[0].customExerciseId)?.imageDataUrl;
  expect(photo?.startsWith('data:image/jpeg;base64,')).toBe(true);
});

test('cached workout stays usable while the account read stalls',async({page})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const userId='55555555-5555-4555-8555-555555555555';
  const stamp='2026-10-19T00:00:00.000Z';
  await page.addInitScript(({id,state,base})=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
    localStorage.setItem('tuudo.training.offline.v1.'+id,JSON.stringify({state,base,dirty:false}));
  },{id:userId,state:plan,base:stamp});
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  let reads=0;
  await page.route('**/rest/v1/training_plans*',()=>{reads++;return new Promise(()=>{});});
  await page.goto('/treinos');
  await expect.poll(()=>reads).toBeGreaterThan(0);
  await page.locator('.wm-today').getByText('Iniciar treino',{exact:true}).click();
  await expect(page.locator('.workout-player')).toBeVisible();
  await page.getByRole('spinbutton',{name:/Quantidade.*série 1/}).fill('10');
  await page.getByRole('button',{name:/Concluir série 1/}).click();
  await expect(page.getByRole('alert').filter({hasText:'Aguarde a sincronização'})).toHaveCount(0);
  const cached=await page.evaluate(id=>JSON.parse(localStorage.getItem('tuudo.training.offline.v1.'+id)!),userId);
  expect(cached.dirty).toBe(true);
  expect(cached.state.sessions[0].sets).toHaveLength(1);
});

test('full localStorage and a stalled cloud save do not block series or skipping rest',async({page})=>{
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  const id='66666666-6666-4666-8666-666666666666';
  const stamp='2026-10-19T00:00:00.000Z';
  await page.addInitScript(({id,state,stamp})=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    const key='tuudo.training.offline.v1.'+id;
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
    if(!sessionStorage.getItem('quota-test'))localStorage.setItem(key,JSON.stringify({state,base:stamp,dirty:false}));
    sessionStorage.setItem('quota-test','1');
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===key)throw new DOMException('Storage is full','QuotaExceededError');
      write.call(this,name,value);
    };
  },{id,state:plan,stamp});
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/training_plans*',route=>route.request().method()==='GET'?route.fulfill({json:{state:plan,updated_at:stamp}}):new Promise(()=>{}));
  await page.goto('/treinos');
  await page.getByRole('button',{name:/Iniciar treino/}).click();
  await page.getByRole('spinbutton',{name:/Quantidade.*série 1/}).fill('10');
  await page.getByRole('button',{name:/Concluir série 1/}).click();
  await expect(page.locator('.workout-player-active-set-heading')).toContainText('Série 2 · registrar');
  await page.getByRole('button',{name:'Pular',exact:true}).click();
  await expect(page.getByRole('spinbutton',{name:/Quantidade.*série 2/})).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('spinbutton',{name:/Quantidade.*série 2/})).toBeEnabled();
  await page.getByRole('button',{name:'Encerrar treino agora'}).click();
  await page.getByRole('dialog',{name:'Encerrar treino'}).getByRole('button',{name:/Encerrar treino \(1\//}).click();
  await expect(page).toHaveURL(/tab=progress/);
  await page.goto('/treinos');
  await expect(page.getByRole('button',{name:/Iniciar treino/})).toBeVisible();
  await expect(page.getByRole('button',{name:/Retomar treino/})).toHaveCount(0);
});
