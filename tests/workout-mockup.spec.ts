import {expect,test} from '@playwright/test';

test('workout reference mockup keeps its navigation and training interactions',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  await page.goto('/treinos');
  await expect(page.getByRole('heading',{name:'Treino de Hoje'})).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Navegação do treino'})).toBeVisible();
  await expect(page.locator('.sidebar')).toBeHidden();
  await page.screenshot({path:'test-results/workout-mockup-preview.png'});
  const nav=page.getByRole('navigation',{name:'Navegação do treino'});
  await nav.getByRole('button',{name:'Treinar'}).click();
  await expect(page.getByRole('heading',{name:'Treino A: Peito e Tríceps'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Supino Reto com Barra'})).toBeVisible();
  await page.getByRole('button',{name:'Informações: Supino Reto com Barra'}).click();
  await expect(page.locator('.wm-toast')).toContainText('Exibindo dicas de execução para: Supino Reto');
  const set=page.locator('.wm-set-row').nth(2).getByRole('button');
  await set.click();
  await expect(set).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await nav.getByRole('button',{name:'Evolução'}).click();
  await expect(page.getByRole('heading',{name:'Evolução & Cargas'})).toBeVisible();
  await nav.getByRole('button',{name:'Perfil'}).click();
  await expect(page.getByRole('heading',{name:'Rodrigo Nunes'})).toBeVisible();
  await page.getByRole('button',{name:'Gerenciar Meus Treinos'}).click();
  await expect(page.getByRole('heading',{name:'Encontre seu ritmo.'})).toBeVisible();
});
