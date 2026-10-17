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
  await page.getByRole("button", { name: "Captura rápida" }).click();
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
  await expect(
    page.getByRole("button", { name: "Caminhar no parque" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Captura rápida" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("all routes work on mobile without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    "/",
    "/financas",
    "/treinos",
    "/agenda",
    "/metas",
    "/assistente",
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
  await page.getByRole("button", { name: "Começar treino" }).click();
  await expect(page.getByText("Sessão demonstrativa iniciada")).toBeVisible();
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
  await expect(
    page.getByRole("heading", { name: "Reserva de tranquilidade" }),
  ).toBeVisible();
});
