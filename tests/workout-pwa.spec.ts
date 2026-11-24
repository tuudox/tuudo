import {test,expect} from '@playwright/test';
import {createTrainingPlan} from '../src/features/workouts/workout-plan';
test('installed app reloads its workout and exercise images without network',async({page,context})=>{
  test.skip(!process.env.TUUDO_WORKOUT_PREVIEW,'Requires the production service worker.');
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  await page.addInitScript(value=>{sessionStorage.setItem('tuudo.demo','true');if(!localStorage.getItem('tuudo.demo.training-plan.v1'))localStorage.setItem('tuudo.demo.training-plan.v1',JSON.stringify(value));},plan);
  await page.goto('/treinos?view=legacy');await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const image='/exercises/Barbell_Shrug_Behind_The_Back/0.jpg';
  expect(await page.evaluate(async url=>(await fetch(url)).ok,image)).toBe(true);
  await context.setOffline(true);await page.reload();
  await expect(page.getByRole('button',{name:'Iniciar Treino A',exact:true})).toBeVisible();
  await page.getByLabel('Buscar exercício ou músculo').fill('Supino com halteres');
  const library=page.getByRole('region',{name:'Biblioteca de exercícios'});
  await expect(library).toContainText('Supino com halteres');
  expect(await page.evaluate(async url=>(await fetch(url)).ok,image)).toBe(true);
});
