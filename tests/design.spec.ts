import {test, expect} from '@playwright/test';
import {seedFinanceAccount, selectFinanceView} from './fixtures/finance';
test('mobile navigation groups destinations and keeps Assistant searchable', async ({page}) => {
  await seedFinanceAccount(page);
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
  await page.getByRole('link',{name:/Metas de treino/}).click();
  await expect(page.getByRole('heading',{name:'Metas de treino'})).toBeVisible();
  await page.getByRole('link',{name:'Abrir metas em Treinos'}).click();
  await expect(page).toHaveURL(/\/treinos#workout-targets-title$/);
  await nav.getByRole('link',{name:'Mais',exact:true}).click();
  await expect(nav.getByRole('link',{name:'Mais',exact:true})).toHaveClass(/active/);
  await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await page.getByRole('combobox',{name:'Buscar em todo o TUUDO'}).fill('Assistente');
  await page.getByRole('option',{name:/Assistente/}).click();
  await expect(page.getByRole('heading',{name:'Vamos abrir espaço.'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Nova tarefa'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('account and card tiles open their own ledgers, reset list filters and support keyboard',async({page})=>{
  await seedFinanceAccount(page);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  await page.getByLabel('Buscar movimentações').fill('sem correspondência');
  await page.getByRole('button',{name:'Ver movimentações de Conta do dia a dia',exact:true}).click();
  await expect(page.getByLabel('Conta',{exact:true})).toHaveValue('a');
  await expect(page.getByLabel('Buscar movimentações')).toHaveValue('');
  await expect(page.getByRole('heading',{name:'Movimentações · Conta do dia a dia',exact:true})).toBeVisible();
  await expect(page.locator('#account-ledger-title').locator('..').locator('..')).toBeFocused();
  await expect(page.locator('.finance-movement')).toHaveCount(5);
  await page.getByRole('button',{name:'Ver todas as contas',exact:true}).click();
  await expect(page.getByLabel('Conta',{exact:true})).toHaveValue('todas');
  await selectFinanceView(page,'Faturas');
  await page.getByLabel('Buscar compras').fill('sem correspondência');
  const tile=page.getByRole('button',{name:'Ver fatura de Cartão de viagens',exact:true});
  await tile.focus();await page.keyboard.press('Enter');
  await expect(page.getByLabel('Cartão',{exact:true})).toHaveValue('card-b');
  await expect(page.getByLabel('Buscar compras')).toHaveValue('');
  await expect(page.getByRole('heading',{name:'Fatura · Cartão de viagens',exact:true})).toBeVisible();
  await expect(page.getByLabel('Fatura selecionada',{exact:true})).toBeFocused();
  await expect(page.locator('.finance-movement')).toHaveCount(1);
  await expect(page.locator('.finance-movement')).toContainText('Hospedagem');
  await page.getByRole('button',{name:'Ver todos os cartões',exact:true}).click();
  await expect(page.getByLabel('Cartão',{exact:true})).toHaveValue('todos');
  await expect(page.locator('.finance-movement')).toHaveCount(3);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});


test('editing a registration brings its form into view and focuses the editor on desktop and mobile',async({page})=>{
  await seedFinanceAccount(page);
  for(const width of [390,1280]){
    await page.setViewportSize({width,height:844});
    await page.goto('/financas');
    await page.getByRole('link',{name:'Mais',exact:true}).click();
    await page.getByRole('link',{name:/Cadastros financeiros/}).click();
    const views=page.getByRole('navigation',{name:'Visões financeiras'});
    await expect(views).toHaveCount(0);
    const editor=page.locator('.management-editor');
    const edit=page.getByRole('button',{name:'Editar cartão Cartão de viagens',exact:true});
    await edit.click();
    await expect(editor).toBeFocused();
    await expect(editor.getByRole('heading',{name:'Editar cartão',exact:true})).toBeInViewport();
    await edit.click();
    await expect(editor).toBeFocused();
    await expect(editor.getByRole('heading',{name:'Editar cartão',exact:true})).toBeInViewport();
    await page.getByRole('button',{name:'Editar conta Reserva',exact:true}).click();
    await expect(editor).toBeFocused();
    await page.getByRole('button',{name:'Novo cartão',exact:true}).click();
    await expect(editor).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});
