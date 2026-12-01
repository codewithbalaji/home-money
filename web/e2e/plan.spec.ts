import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

const EMAIL = "lakshmi@example.com";
const PASSWORD = "password123";

async function loginSeed(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe.configure({ timeout: 90_000 });

test("SIP calculator shows future value, invested and growth", async ({ page }) => {
  await loginSeed(page);
  await page.goto("/plan");
  await expect(page.getByRole("heading", { name: "Calculators" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("tab", { name: "SIP" }).click();
  await page.getByLabel("Monthly amount").fill("5000");
  await expect(page.getByText(/could grow to about/)).toBeVisible();
  await expect(page.getByText("You would put in ₹6,00,000.")).toBeVisible();
});

test("seed budgets and goals render; safe-to-invest is prefilled", async ({ page }) => {
  await loginSeed(page);
  await page.goto("/plan");
  await expect(page.getByRole("heading", { name: "Budgets", exact: true })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Budgets" }).getByText("Grocery", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Close the gold loan" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Safe to invest" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("tab", { name: "Safe to invest" }).click();
  await expect(page.getByLabel("Monthly income")).not.toHaveValue("");
  await expect(
    page.getByText(/is left after your commitments|more than your income/),
  ).toBeVisible();
});

test("a fresh household can set a budget and add a goal", async ({ page }) => {
  await signUpAndCreateHousehold(page, "plan");
  await page.goto("/plan");
  await expect(page.getByText("No budgets for this cycle yet")).toBeVisible();

  await page.getByLabel("Category").selectOption({ label: "Grocery" });
  await page.getByLabel("Monthly limit").fill("1000");
  await page.getByRole("button", { name: "Set budget" }).click();
  const budgets = page.getByRole("list", { name: "Budgets" });
  await expect(budgets.getByText("Grocery", { exact: true }).first()).toBeVisible();
  await expect(budgets).toContainText("₹1,000");
  await expect(budgets).toContainText("0% used");

  await page.getByLabel("Goal name").fill("Laptop");
  await page.getByLabel("Target amount").fill("50000");
  await page.getByRole("button", { name: "Add goal" }).click();
  await expect(page.getByRole("heading", { name: "Laptop" })).toBeVisible();
  await page.getByRole("button", { name: "Add saved Laptop" }).click();
  await page.getByLabel("Amount to add").fill("5000");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("(10%)")).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`plan page has no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await loginSeed(page);
    await page.goto("/plan");
    await expect(page.getByRole("heading", { name: "Calculators" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "SIP" })).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
}
