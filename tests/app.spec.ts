import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("tuudo.demo", "true"));
});

test("capture, completion and reload preserve local tasks; dialog traps focus", async ({
  page,
}) => {
  await page.goto("/");
  if (
    await page
      .getByRole("button", { name: "Conhecer demonstração" })
      .isVisible()
  )
    await page.getByRole("button", { name: "Conhecer demonstração" }).click();
  await page.getByRole("button", { name: "Nova tarefa" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByLabel("Sua tarefa ou ideia")).toBeFocused();
  await page.evaluate(() =>
    document.querySelector<HTMLButtonElement>("header button")?.focus(),
  );
  await expect(page.getByLabel("Sua tarefa ou ideia")).toBeFocused();
  await page.getByLabel("Sua tarefa ou ideia").fill("Caminhar no parque");
  await page.getByRole("button", { name: "Guardar ideia" }).click();
  await page.getByRole("button", { name: "Caminhar no parque" }).click();
  await page.reload();
  await page.locator("details.task-history > summary").click();
  await expect(
    page.getByRole("button", { name: "Caminhar no parque" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Nova tarefa" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("all routes work on mobile without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const route of [
    "/",
    "/financas",
    "/financas?view=investments",
    "/treinos",
    "/agenda",
    "/metas",
    "/assistente",
    "/podcast",
    "/embarques",
    "/escalas",
    "/agua",
    "/mais/agua",
    "/ingles",
    "/telegram",
    "/notificacoes",
    "/dados",
    "/mais",
  ]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/treinos");
  await expect(page.getByRole("button", { name: "Montar sugestão do TUUDO" })).toBeVisible();
});

test("home keeps quick expense entry in the sticky header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  if (
    await page
      .getByRole("button", { name: "Conhecer demonstração" })
      .isVisible()
  )
    await page.getByRole("button", { name: "Conhecer demonstração" }).click();

  await expect(page.getByRole("button", { name: "Nova tarefa" })).toBeVisible();
  const quickExpense = page.getByRole("button", { name: "Fazer lançamento rápido" });
  await expect(quickExpense).toBeVisible();
  await quickExpense.click();
  await expect(page.getByRole("dialog", { name: "Novo lançamento" })).toBeVisible();
});

test("installed shell serves routes offline after initial visit", async ({
  page,
  context,
}) => {
  await page.goto("/");
  if (
    await page
      .getByRole("button", { name: "Conhecer demonstração" })
      .isVisible()
  )
    await page.getByRole("button", { name: "Conhecer demonstração" }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await context.setOffline(true);
  await page.goto("/metas");
  await expect(page.getByRole("heading", { name: "Metas de treino" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir metas em Treinos" })).toBeVisible();
});
