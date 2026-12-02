import { readFile } from "node:fs/promises";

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

test("JSON backup and CSV export download with dated names", async ({ page }) => {
  await loginSeed(page);
  await page.goto("/settings/data");

  const json = page.waitForEvent("download");
  await page.getByRole("link", { name: "Full backup (JSON)" }).click();
  const backup = await json;
  expect(backup.suggestedFilename()).toMatch(/^home-money-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const body = JSON.parse(await readFile((await backup.path()) as string, "utf8"));
  expect(body.schema_version).toBeGreaterThan(0);
  expect(body.transactions.length).toBeGreaterThan(0);

  const csv = page.waitForEvent("download");
  await page.getByRole("link", { name: "Transactions (CSV)" }).click();
  const file = await csv;
  expect(file.suggestedFilename()).toMatch(/^transactions-all-\d{4}-\d{2}-\d{2}\.csv$/);
  const text = await readFile((await file.path()) as string, "utf8");
  expect(text.split("\r\n")[0]).toContain("Amount");
});

test("CSV import previews errors, imports valid rows once and skips duplicates", async ({
  page,
}) => {
  await signUpAndCreateHousehold(page, "import");
  await page.goto("/settings/data");
  const csv = [
    "Date,Amount,Kind,Category,Wallet,Member,Note",
    "2026-11-20,450.50,expense,Grocery,,,Vegetables e2e",
    '21/11/2026,"1,200",expense,grocery,,,Rice e2e',
    "2026-11-22,50000,income,Salary,,,November pay",
    "2026-11-23,abc,expense,Grocery,,,Bad amount",
    "2026-11-24,10,expense,Nope,,,Bad category",
  ].join("\n");
  const upload = () =>
    page.getByLabel("CSV file").setInputFiles({
      name: "bank.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
  await upload();
  await expect(page.getByText("5 rows: 3 ready, 2 with problems.")).toBeVisible();
  await expect(page.getByText("Enter a valid amount.")).toBeVisible();
  await expect(page.getByText("No category with that name.")).toBeVisible();

  await page.getByRole("button", { name: "Import 3 rows" }).click();
  await expect(page.getByText("3 transactions imported.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("2 rows were skipped because of problems.")).toBeVisible();

  await page.goto("/transactions?period=2026-11-20");
  await expect(page.getByText("Vegetables e2e").locator("visible=true").first()).toBeVisible();

  // Importing the same file again creates nothing new.
  await page.goto("/settings/data");
  await upload();
  await page.getByRole("button", { name: "Import 3 rows" }).click();
  await expect(page.getByText("0 transactions imported.")).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByText("3 rows were skipped because the same entry already exists."),
  ).toBeVisible();
});

test("data page has no axe violations", async ({ page }) => {
  await loginSeed(page);
  await page.goto("/settings/data");
  await expect(page.getByRole("heading", { name: "Import transactions" })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
});
