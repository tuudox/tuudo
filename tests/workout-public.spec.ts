import {test,expect} from '@playwright/test';
import {createTrainingPlan} from '../src/features/workouts/workout-plan';
test('published workouts render the integrated appearance and save a demo set',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  const plan=createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'});
  await page.addInitScript(value=>{sessionStorage.setItem('tuudo.demo','true');localStorage.setItem('tuudo.demo.training-plan.v1',JSON.stringify(value));},plan);
  await page.goto('/treinos');
  await expect(page.getByRole('heading',{name:'Encontre seu ritmo.'})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.getByRole('region',{name:'Biblioteca de exercícios'})).toContainText('871 exercícios');
  await page.getByRole('button',{name:'Iniciar treino de Segunda',exact:true}).click();
  const form=page.locator('.workout-set-form').first();
  await form.getByLabel('Quantidade').fill('10');await form.getByLabel('Carga (kg)').fill('12,5');
  await form.getByRole('button',{name:'Concluir série 1',exact:true}).click();
  await expect(page.locator('.workout-completed-set').first()).toContainText('12,5 kg');
  await page.screenshot({path:'docs/validation/workouts-public-mobile.png'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
