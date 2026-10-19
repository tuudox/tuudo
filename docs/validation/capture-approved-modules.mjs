import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const url=process.argv[2]||'http://127.0.0.1:4382';
const folder=process.argv[3]||'docs/validation/modules-local';
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext();
const page=await context.newPage();
const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.addInitScript(()=>{
 sessionStorage.setItem('tuudo.demo','true');
 if(!localStorage.getItem('tuudo.ui-preferences.v1'))localStorage.setItem('tuudo.ui-preferences.v1',JSON.stringify({theme:'light',hideValues:false}));
});
const checks=[];
async function capture(name,width){
 await page.evaluate(async()=>{await document.fonts.ready});
 const state=await page.evaluate(()=>({theme:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth>innerWidth,background:getComputedStyle(document.body).backgroundColor}));
 checks.push({name,width,...state});
 if(state.theme!=='dark'||state.overflow)throw new Error(JSON.stringify({name,width,...state}));
 await page.screenshot({path:`${folder}/${name}-${width}.png`,fullPage:false});
}
try{
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width>700?1100:844});
  await page.goto(url+'/');await page.locator('.today-screen').waitFor();await capture('hoje',width);
  await page.goto(url+'/financas');await page.locator('.finance-projection').waitFor();
  for(const [label,name,selector] of [['Resumo e contas','financas','.finance-projection'],['Orçamento','orcamento','.budget-hero'],['Análises','analises','.reports-hero'],['Patrimônio','patrimonio','.investments-hero'],['Faturas','faturas','.cards-invoice-summary'],['Lançamentos','lancamentos','.entries-screen'],['Câmbio','cambio','[aria-labelledby="exchange-title"]']]){
   if(width<600){await page.locator('.finance-mobile-menu summary').click();await page.locator('.finance-mobile-menu-list').getByRole('button',{name:label,exact:true}).click()}
   else await page.getByRole('navigation',{name:'Visões financeiras'}).getByRole('button',{name:label,exact:true}).click();
   await page.locator(selector).waitFor();await page.evaluate(()=>scrollTo(0,0));await capture(name,width);
  }
  for(const [route,name,selector] of [['/agenda','agenda','.calendar-panel.module'],['/treinos','treinos','.workout-screen'],['/metas','metas','.goals-empty'],['/assistente','assistente','.assistant-module'],['/mais','mais','.more-hub'],['/dados','dados','.app-data-screen'],['/financas?view=manage','cadastros','.account-management'],['/financas?view=reconciliation','conciliacao','.account-reconciliation']]){
   await page.goto(url+route);await page.locator(selector).waitFor();await capture(name,width);
  }
 }
 if(errors.length)throw new Error(JSON.stringify(errors));
 await writeFile(`${folder}/checks.json`,JSON.stringify({url,checks,errors},null,2));
 console.log(JSON.stringify({url,screenshots:checks.length,allDark:true,overflow:false,errors}));
}finally{await browser.close()}
