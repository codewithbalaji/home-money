import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

async function loginSeed(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("lakshmi@example.com");
  await page.getByLabel("Password").fill("password123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe.configure({ timeout: 90_000 });

test("net worth renders assets, debts, trend table and the gold rate card", async ({ page }) => {
  await loginSeed(page);
  await page.goto("/net-worth");
  await expect(page.getByRole("heading", { name: "Net worth", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What you own" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Month by month" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gold rate" })).toBeVisible();
  await expect(page.getByText(/Updated .* ago|Updated today/)).toBeVisible();
  const assets = page.getByRole("list", { name: "Assets" });
  await expect(assets.getByText("Gold chain (5 sovereign)", { exact: true }).first()).toBeVisible();
  await expect(assets.getByText(/22K/).first()).toBeVisible();
});

test("a fresh admin can add assets and set the gold rate", async ({ page }) => {
  await signUpAndCreateHousehold(page, "networth");
  await page.goto("/net-worth");
  await expect(page.getByText("Add your assets and loans")).toBeVisible();

  await page.getByLabel("Name").fill("Fixed deposit");
  await page.getByLabel("Kind").selectOption("savings");
  await page.getByLabel("Current value").fill("10000");
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(
    page.getByRole("list", { name: "Assets" }).getByText("Fixed deposit", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "What you own" })).toBeVisible();

  await page.getByLabel("New 22 carat rate").fill("7000");
  await page.getByRole("button", { name: "Update rates" }).click();
  await expect(page.getByText("₹7,000 per gram")).toBeVisible();

  await page.getByLabel("Name").fill("Ring");
  await page.getByLabel("Kind").selectOption("gold");
  await page.getByLabel(/^Weight/).fill("2");
  await page.getByRole("button", { name: "Add asset" }).click();
  const ring = page
    .getByRole("list", { name: "Assets" })
    .getByRole("listitem")
    .filter({ hasText: "Ring" });
  await expect(ring).toContainText("22K");
});

for (const scheme of ["light", "dark"] as const) {
  test(`net worth page has no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await loginSeed(page);
    await page.goto("/net-worth");
    await expect(page.getByRole("heading", { name: "Gold rate" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Month by month" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
}
