import {test,expect} from '@playwright/test';

test('preserves locally queued English progress when reconnecting to an older account copy',async({page})=>{
  const userId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const state={started:true,focus:'both',level:'A1',dailyMinutes:10,completedLessonIds:[],knownPhraseIds:[],studyDates:[],skillStats:{reading:{attempts:0,scoreTotal:0,bestScore:0},listening:{attempts:0,scoreTotal:0,bestScore:0},writing:{attempts:0,scoreTotal:0,bestScore:0},speaking:{attempts:0,scoreTotal:0,bestScore:0}},examResults:{}};
  const local={...state,level:'A2'};
  await page.addInitScript(({id,local})=>{const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',expires_at:4102444800,user}));localStorage.setItem('tuudo.english.study.v1.'+id,JSON.stringify(local));localStorage.setItem('tuudo.english.pending.v1.'+id,'1');},{id:userId,local});
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>new URL(route.request().url()).pathname.startsWith('/auth/v1/')?route.fulfill({json:[]}):route.fallback());
  let remote=state;
  await page.route('**/rest/v1/english_study*',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{state:remote,updated_at:'2026-11-24T10:00:00.000Z'}});
    remote=route.request().postDataJSON().state;
    return route.fulfill({json:[{updated_at:'2026-11-24T10:01:00.000Z'}]});
  });
  await page.goto('/ingles');
  await expect(page.getByRole('alert').filter({hasText:'Há progresso diferente neste aparelho e na conta'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Nível A2'})).toBeVisible();
  await page.getByRole('button',{name:'Manter progresso deste aparelho'}).click();
  await expect.poll(()=>remote.level).toBe('A2');
  expect(await page.evaluate(id=>localStorage.getItem('tuudo.english.pending.v1.'+id),userId)).toBeNull();
});
