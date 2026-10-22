import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
test('workout push notifications can play the device sound and open workouts while finance keeps its route',async()=>{
  const handlers:Record<string,(event:any)=>void>={};const shown:any[]=[];const opened:string[]=[];
  const self={__WB_MANIFEST:[],location:{origin:'https://tuudo.example'},skipWaiting(){},addEventListener(name:string,handler:(event:any)=>void){handlers[name]=handler;},registration:{showNotification(title:string,options:unknown){shown.push({title,...options as object});return Promise.resolve();}},clients:{matchAll:async()=>[],openWindow:async(url:string)=>{opened.push(url);}}};
  const source=readFileSync('src/sw.js','utf8').replace(/^import.*$/gm,'');
  runInNewContext(source,{self,URL,clientsClaim(){},cleanupOutdatedCaches(){},precacheAndRoute(){},registerRoute(){},NavigationRoute:class{},createHandlerBoundToURL(){}});
  let pending:Promise<unknown>=Promise.resolve();
  handlers.push({data:{json:()=>({kind:'workout-rest',title:'Descanso',body:'Próxima série',tag:'tuudo-workout-test'})},waitUntil(value:Promise<unknown>){pending=value;}});await pending;
  expect(shown[0]).toMatchObject({data:{url:'/treinos'},tag:'tuudo-workout-test'});expect(shown[0].silent).toBeUndefined();
  handlers.notificationclick({notification:{data:{url:'/treinos'},close(){}},waitUntil(value:Promise<unknown>){pending=value;}});await pending;
  expect(opened).toEqual(['https://tuudo.example/treinos']);
  handlers.push({data:{json:()=>({title:'Vencimento'})},waitUntil(value:Promise<unknown>){pending=value;}});await pending;
  expect(shown[1].data.url).toBe('/financas');expect(shown[1].silent).toBeUndefined();
});
