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
    if (route === "/podcast") await expect(page.locator(".quick-entry-fab")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/treinos");
  await expect(page.getByRole("button", { name: "Montar sugestão do TUUDO" })).toBeVisible();
});

test("shift schedule fits narrow and desktop viewports with usable controls", async ({ page }) => {
  for (const width of [360, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/escalas");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const layout = await page.evaluate(() => {
      const viewportWidth = document.documentElement.clientWidth;
      const panels = [...document.querySelectorAll<HTMLElement>(".shift-schedule-screen > .panel")]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left, right: rect.right, width: rect.width };
        });
      const controls = [...document.querySelectorAll<HTMLElement>(
        ".shift-back, .shift-month-nav button, .shift-profiles button, .shift-section-head button, .shift-day-actions button, .shift-actions button, .shift-empty button, .shift-export-row button, .shift-rule-actions button, .agenda-shifts-link",
      )].map((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      return { viewportWidth, scrollWidth: document.documentElement.scrollWidth, panels, controls };
    });
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.panels.every((panel) => panel.left >= 0 && panel.right <= layout.viewportWidth)).toBe(true);
    expect(layout.controls.every((control) => control.width >= 40 && control.height >= 40)).toBe(true);
  }
});

test("Metas opens its section within Treinos", async ({ page }) => {
  await page.goto("/metas");
  await page.getByRole("link", { name: "Abrir metas em Treinos" }).click();
  await expect(page).toHaveURL(/\/treinos#workout-targets-title$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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

test("offline badge counts queued finance writes", async ({ page }) => {
  const userId = "550e8400-e29b-41d4-a716-446655440077";
  await page.addInitScript((id) => {
    localStorage.setItem("tuudo.auth.v1", JSON.stringify({
      access_token: "test.test.test",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: 4102444800,
      refresh_token: "test-refresh",
      user: { id, aud: "authenticated", role: "authenticated", email: "test@example.com", app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, created_at: "2026-10-17T12:00:00.000Z" },
    }));
    localStorage.setItem(`tuudo.finance.pending.v1.${id}`, JSON.stringify({ state: {} }));
    localStorage.setItem(`tuudo.finance.pending-writes.v1.${id}`, JSON.stringify([
      { id: "budget", table: "category_budgets", onConflict: "user_id,month,category", payload: {} },
      { id: "alerts", table: "finance_notification_preferences", onConflict: "user_id", payload: {} },
    ]));
  }, userId);
  await page.goto("/");
  await expect(page.locator(".offline-header-badge")).toHaveText("3 alterações pendentes");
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
