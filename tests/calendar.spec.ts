import {test,expect,type Page} from '@playwright/test';
import {calendarDate,dayRange,listCalendars,listDayEvents,normalizeEvent,eventDuration} from '../src/features/calendar/google-calendar';

test('calendar day follows Sao Paulo and all-day events use exclusive end dates',()=>{
  expect(calendarDate(new Date('2026-10-19T01:30:00Z'))).toBe('2026-10-18');
  expect(dayRange('2026-10-18')).toEqual({timeMin:'2026-10-18T03:00:00.000Z',timeMax:'2026-10-19T03:00:00.000Z',timeZone:'America/Sao_Paulo'});
  expect(()=>dayRange('2026-02-30')).toThrow();
  const cal={id:'test',name:'Pessoal',primary:true};
  expect(normalizeEvent({id:'cancel',status:'cancelled'},cal)).toBeNull();
  expect(normalizeEvent({id:'declined',attendees:[{self:true,responseStatus:'declined'}]},cal)).toBeNull();
  const event=normalizeEvent({id:'all-day',start:{date:'2026-10-18'},end:{date:'2026-10-19'},htmlLink:'javascript:alert(1)'},cal)!;
  expect(event.allDay).toBe(true);expect(event.url).toBeUndefined();expect(eventDuration(event)).toBe('Dia inteiro');
});
test('calendar reads every page with bearer header, excludes cancelled and sorts actual instants',async()=>{
  const requests:URL[]=[];
  const request:typeof fetch=async(input,options)=>{
    const url=new URL(String(input));requests.push(url);
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer test-only');
    expect(url.searchParams.has('access_token')).toBe(false);expect(options?.cache).toBe('no-store');
    if(url.pathname.endsWith('/calendarList'))return Response.json(url.searchParams.has('pageToken')?{items:[{id:'work',summary:'Trabalho'}]}:{items:[{id:'main',summary:'Marcio Vinicius',primary:true}],nextPageToken:'page2'});
    expect(url.searchParams.get('singleEvents')).toBe('true');
    return Response.json({items:[{id:'later',summary:'Depois',start:{dateTime:'2026-10-18T10:00:00-03:00'},end:{dateTime:'2026-10-18T11:00:00-03:00'}},{id:'earlier',summary:'Antes',start:{dateTime:'2026-10-18T12:00:00Z'},end:{dateTime:'2026-10-18T13:00:00Z'}},{id:'gone',status:'cancelled'}]});
  };
  const calendars=await listCalendars('test-only',undefined,request);expect(calendars).toHaveLength(2);
  const events=await listDayEvents('test-only',calendars.slice(0,1),'2026-10-18',undefined,request);
  expect(events.map(e=>e.title)).toEqual(['Antes','Depois']);expect(requests).toHaveLength(3);
  await expect(listCalendars('test-only',undefined,async()=>new Response('',{status:401}))).rejects.toThrow('expirou');
});

async function setup(page:Page,scenario:'success'|'denied'|'oauth-invalid-client'='success'){
  await page.clock.install({time:new Date('2026-10-18T12:00:00Z')});
  await page.addInitScript(()=>{
    const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-10-01T00:00:00Z'};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test-header.test-payload.test-signature',refresh_token:'test-refresh',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user}));
    localStorage.setItem('tuudo.google.calendar.token.'+user.id,JSON.stringify({value:'legacy-google-token-secret',expiresAt:Date.now()+3600000}));
  });
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{initCodeClient:config=>({requestCode:()=>config.callback(${scenario==='denied'?JSON.stringify({error:'access_denied'}):JSON.stringify({code:'google-one-time-test-code'})})})}}};`}));
  let authorized=false;
  let accessCalls=0;
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/google-calendar',async route=>{
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers().authorization).toMatch(/^Bearer /);
    const body=route.request().postDataJSON() as {action:string;code?:string};
    if(body.action==='exchange'){
      expect(route.request().headers()['x-requested-with']).toBe('XmlHttpRequest');
      expect(body.code).toBe('google-one-time-test-code');
      if(scenario==='oauth-invalid-client')return route.fulfill({status:400,json:{error:'google_oauth_invalid_client'}});
      authorized=true;return route.fulfill({json:{connected:true}});
    }
    if(body.action==='disconnect'){authorized=false;return route.fulfill({json:{connected:false}});}
    if(body.action==='access'){
      if(!authorized)return route.fulfill({json:{connected:false}});
      accessCalls++;
      const expiresAt=await page.evaluate(()=>new Date(Date.now()+3600_000).toISOString());
      return route.fulfill({json:{connected:true,accessToken:`google-test-token-never-store-${accessCalls}`,expiresAt}});
    }
    return route.fulfill({status:400,json:{error:'invalid_request'}});
  });
  await page.route('https://www.googleapis.com/calendar/v3/**',async route=>{
    const url=new URL(route.request().url());expect(route.request().method()).toBe('GET');
    if(url.pathname.endsWith('/calendarList'))return route.fulfill({json:{items:[{id:'main',summary:'Marcio Vinicius',primary:true},{id:'work',summary:'Trabalho'}]}});
    return route.fulfill({json:{items:url.pathname.includes('/main/')?[{id:'one',summary:'Compromisso de teste',start:{dateTime:'2026-10-18T14:00:00-03:00'},end:{dateTime:'2026-10-18T15:00:00-03:00'},htmlLink:'https://calendar.google.com/calendar/event?eid=test'}]:[{id:'two',summary:'Reunião de teste',start:{dateTime:'2026-10-18T16:00:00-03:00'},end:{dateTime:'2026-10-18T16:30:00-03:00'}}]}});
  });
  return {getAccessCalls:()=>accessCalls};
}
test('Google calendar keeps Today focused on events and puts connection controls in Agenda',async({page})=>{
  const connectGoogle=()=>page.getByRole('region',{name:'Google Agenda'}).getByRole('button',{name:'Conectar Google Agenda',exact:true});
  const {getAccessCalls}=await setup(page);await page.setViewportSize({width:390,height:844});await page.goto('/agenda');
  await connectGoogle().click();
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toBeVisible();
  await page.getByText('Calendários exibidos · 1',{exact:true}).click();
  await page.getByLabel('Trabalho',{exact:true}).check();
  await expect(page.getByRole('heading',{name:'Reunião de teste',exact:true})).toBeVisible();
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Hoje',exact:true}).click();
  await expect(page.getByRole('region',{name:'Sua agenda'}).getByRole('heading',{name:'Reunião de teste',exact:true})).toBeVisible();
  const todayAgenda=page.getByRole('region',{name:'Sua agenda'});
  await expect(todayAgenda.getByRole('button',{name:'Atualizar agenda'})).toHaveCount(0);
  await expect(todayAgenda.getByRole('button',{name:'Desconectar Google Agenda'})).toHaveCount(0);
  await expect(todayAgenda.getByText(/Calendários exibidos/)).toHaveCount(0);
  await expect(todayAgenda.getByText('Privacidade da agenda')).toHaveCount(0);
  expect(await page.evaluate(()=>Object.values(localStorage).join('').includes('google-test-token-never-store'))).toBe(false);
  expect(await page.evaluate(()=>Object.values(localStorage).join('').includes('legacy-google-token-secret'))).toBe(false);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await todayAgenda.screenshot({path:'docs/validation/google-agenda-mobile.png'});
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('link',{name:'Agenda',exact:true}).click();
  await expect(page.getByRole('button',{name:'Atualizar agenda'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Desconectar Google Agenda'})).toBeVisible();
  await expect(page.getByText('Calendários exibidos · 2',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Desconectar Google Agenda',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toHaveCount(0);
  await connectGoogle().click();
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toBeVisible();
  await page.clock.fastForward(3600_000);
  await expect.poll(getAccessCalls).toBeGreaterThan(2);
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toBeVisible();
});
test('denied consent leaves events hidden and offers another attempt',async({page})=>{
  const connectGoogle=()=>page.getByRole('region',{name:'Google Agenda'}).getByRole('button',{name:'Conectar Google Agenda',exact:true});
  await setup(page,'denied');await page.goto('/agenda');
  await connectGoogle().click();
  await expect(page.getByRole('alert')).toContainText('O Google não concluiu a autorização');
  await expect(connectGoogle()).toBeEnabled();
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toHaveCount(0);
});

test('shows a safe, specific message when Google rejects the OAuth client secret',async({page})=>{
  const connectGoogle=()=>page.getByRole('region',{name:'Google Agenda'}).getByRole('button',{name:'Conectar Google Agenda',exact:true});
  await setup(page,'oauth-invalid-client');await page.goto('/agenda');
  await connectGoogle().click();
  await expect(page.getByRole('alert')).toContainText('Confira se o segredo pertence ao mesmo cliente OAuth Web');
  await expect(connectGoogle()).toBeEnabled();
});

test('Agenda creates, edits and removes a TUUDO commitment',async({page})=>{
  await setup(page);
  let saved:{id:string;title:string;notes:string;starts_at:string;duration_minutes:number;reminder_minutes:number|null;created_at:string;updated_at:string}|null=null;
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/rest/v1/agenda_events**',async route=>{
    const method=route.request().method();
    if(method==='GET')return route.fulfill({json:saved?[saved]:[]});
    if(method==='POST'||method==='PATCH'){
      const data=route.request().postDataJSON() as Partial<NonNullable<typeof saved>>;
      saved={id:saved?.id||'550e8400-e29b-41d4-a716-446655440010',title:data.title||saved?.title||'',notes:data.notes||'',starts_at:data.starts_at||saved?.starts_at||'',duration_minutes:data.duration_minutes||30,reminder_minutes:data.reminder_minutes??null,created_at:saved?.created_at||new Date().toISOString(),updated_at:new Date().toISOString()};
      return route.fulfill({status:200,json:saved});
    }
    if(method==='DELETE'){saved=null;return route.fulfill({status:204,body:''});}
    return route.fulfill({status:405});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto('/agenda');
  await page.getByRole('button',{name:'Novo compromisso'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Título').fill('Consulta marcada');
  await dialog.getByLabel('Lembrete no celular').selectOption('none');
  await dialog.getByRole('button',{name:'Salvar compromisso'}).click();
  await expect(page.getByRole('heading',{name:'Consulta marcada',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Editar',exact:true}).click();
  await dialog.getByLabel('Título').fill('Consulta atualizada');
  await dialog.getByRole('button',{name:'Salvar alterações'}).click();
  await expect(page.getByRole('heading',{name:'Consulta atualizada',exact:true})).toBeVisible();
  page.on('dialog',alert=>void alert.accept());
  await page.getByRole('button',{name:'Excluir Consulta atualizada'}).click();
  await expect(page.getByRole('heading',{name:'Consulta atualizada',exact:true})).toHaveCount(0);
});

test('Today shows TUUDO commitments even when Google has no events',async({page})=>{
  await setup(page);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/rest/v1/agenda_events**',route=>route.fulfill({json:[{id:'550e8400-e29b-41d4-a716-446655440021',title:'Consulta no TUUDO',notes:'Levar exames',starts_at:'2026-10-18T17:00:00.000Z',duration_minutes:30,reminder_minutes:15}]}));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const todayAgenda=page.getByRole('region',{name:'Sua agenda'});
  await expect(todayAgenda.getByRole('heading',{name:'Consulta no TUUDO',exact:true})).toBeVisible();
  await expect(todayAgenda.getByText('Compromisso TUUDO',{exact:true})).toBeVisible();
  await expect(todayAgenda).not.toContainText('Nenhum compromisso do TUUDO para hoje.');
});

test('calendar restores a valid token after reload without requesting Google authorization',async({page})=>{
  const connectGoogle=()=>page.getByRole('region',{name:'Google Agenda'}).getByRole('button',{name:'Conectar Google Agenda',exact:true});
  await setup(page);
  await page.goto('/agenda');
  await connectGoogle().click();
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toBeVisible();
  await page.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'text/javascript',body:'window.google={accounts:{oauth2:{initCodeClient:()=>{throw new Error("Unexpected authorization after reload")}}}};'}));
  await page.reload();
  await expect(page.getByRole('heading',{name:'Compromisso de teste',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Conectar Google Agenda',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Desconectar Google Agenda',exact:true}).click();
  await page.reload();
  await expect(connectGoogle()).toBeVisible();
});
