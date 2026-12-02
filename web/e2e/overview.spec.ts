import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const EMAIL = "lakshmi@example.com";
const PASSWORD = "password123";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("overview shows due soon, loans, unlogged money and budgets for the seed household", async ({
  page,
}) => {
  await login(page);
  await expect(page.getByRole("heading", { name: "Due in the next 14 days" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Loans", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Unlogged money" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Budgets", exact: true })).toBeVisible();

  // Loans: a progress bar per open debt.
  await expect(page.getByRole("progressbar").first()).toBeVisible();
  // Unlogged: the seed has one 300 gap from the latest unresolved balance check.
  const unlogged = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("heading", { name: "Unlogged money" }) });
  await expect(unlogged).toContainText("₹300");
  await expect(unlogged.getByRole("link", { name: "View report" })).toHaveAttribute(
    "href",
    "/reports/unlogged",
  );
  await expect(page.getByRole("link", { name: "All bills" })).toHaveAttribute("href", "/bills");
});

test("overview has no axe violations with the new blocks", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("heading", { name: "Budgets", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
});
