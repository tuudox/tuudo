import {test,expect} from '@playwright/test';

test('month and entry type filters align at mobile widths',async({page})=>{
  await page.addInitScript(()=>sessionStorage.setItem('tuudo.demo','true'));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas?view=entries');
  const month=page.getByLabel('Mês dos lançamentos');
  const type=page.getByLabel('Tipo de lançamento');
  await expect(month).toBeVisible();
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});
    const [monthBox,typeBox]=await Promise.all([month.boundingBox(),type.boundingBox()]);
    expect(monthBox).not.toBeNull();
    expect(typeBox).not.toBeNull();
    expect(monthBox!.y).toBeCloseTo(typeBox!.y,0);
    expect(monthBox!.width).toBeCloseTo(typeBox!.width,0);
    expect(monthBox!.height).toBeCloseTo(typeBox!.height,0);
    expect(monthBox!.x+monthBox!.width).toBeLessThan(typeBox!.x);
  }
});
