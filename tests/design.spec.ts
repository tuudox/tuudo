import {test, expect} from '@playwright/test';
test('mobile navigation has five destinations, preserves secondary routes and gives month controls comfortable targets', async ({page}) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo','true'));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await expect(page.getByRole('heading',{name:'Saldo projetado no fim do mês'})).toBeVisible();
  const nav=page.getByRole('navigation',{name:'Navegação principal'});
  await expect(nav.locator('a:visible')).toHaveCount(5);
  for (const name of ['Mês anterior','Próximo mês']) {
    const box=await page.getByRole('button',{name}).boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44); expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  const projection=await page.locator('.finance-projection').boundingBox();
  const realized=await page.locator('.finance-result').boundingBox();
  expect(projection!.y).toBeLessThan(realized!.y);
  await expect(page.locator('.projection-calculation dl')).toBeHidden();
  await page.getByText('Como chegamos a esse saldo',{exact:true}).click();
  await expect(page.locator('.projection-calculation dl')).toBeVisible();
  await nav.getByRole('link',{name:'Mais',exact:true}).click();
  await page.getByRole('link',{name:/Metas Acompanhe/}).click();
  await expect(page.getByRole('heading',{name:'Reserva de tranquilidade'})).toBeVisible();
  await expect(nav.getByRole('link',{name:'Mais',exact:true})).toHaveClass(/active/);
  await nav.getByRole('link',{name:'Mais',exact:true}).click();
  await page.getByRole('link',{name:/Assistente Guarde/}).click();
  await expect(page.getByRole('button',{name:'Capturar uma ideia'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
