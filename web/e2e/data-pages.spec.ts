import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// Seed user (local `db:reset` data). Tests never reset the db: every entry they create uses a unique
// note and is deleted again at the end, so existing data is left as found.
const EMAIL = "lakshmi@example.com";
const PASSWORD = "password123";

const uniq = (tag: string) => `e2e-${tag}-${Date.now().toString(36)}`;

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** Wait until client JS has hydrated (dev server compiles on demand). */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
}

async function openQuickAdd(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Add transaction" });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(dialog).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await expect(dialog.getByLabel("Category")).toBeVisible();
  return dialog;
}

async function addExpense(page: Page, amount: string, note: string) {
  const dialog = await openQuickAdd(page);
  await dialog.getByLabel("Amount").fill(amount);
  await dialog.getByLabel("Category").selectOption({ index: 1 });
  await dialog.getByLabel("Note").fill(note);
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/^Added /).first()).toBeVisible();
}

const stat = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).locator("xpath=following-sibling::div[1]");

async function findByNote(page: Page, note: string) {
  await page.goto(`/transactions?q=${encodeURIComponent(note)}`);
  await settle(page);
}

async function deleteByNote(page: Page, note: string) {
  await findByNote(page, note);
  const row = page.getByRole("table").getByRole("row").filter({ hasText: note });
  // Row click target is the category button; fall back to the mobile list.
  const open = page.getByRole("button", { name: /./ }).filter({ hasText: note }).first();
  if (await row.count()) await row.getByRole("button").first().click();
  else await open.click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Transaction deleted")).toBeVisible();
}

test.describe("data pages", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("overview renders numbers and blocks", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
    for (const label of ["Money in", "Money out", "Left"]) {
      await expect(stat(page, label)).toContainText(/\d/);
    }
    await expect(page.getByRole("heading", { name: "Where it went" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "By member" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Last 6 months" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent transactions" })).toBeVisible();
  });

  test("quick add expense appears in the list and changes the totals; edit, delete, undo", async ({
    page,
  }, info) => {
    test.skip(info.project.name === "pixel-7", "desktop covers the table flow");
    const note = uniq("exp");
    await settle(page);
    const before = await stat(page, "Money out").textContent();
    await addExpense(page, "100000", note);
    await expect
      .poll(async () => stat(page, "Money out").textContent(), { timeout: 15_000 })
      .not.toBe(before);

    // Appears in Transactions.
    await findByNote(page, note);
    const row = page.getByRole("row").filter({ hasText: note });
    await expect(row).toBeVisible();
    await expect(row).toContainText("1,00,000");

    // Edit in the dialog.
    await row.getByRole("button").first().click();
    const dialog = page.getByRole("dialog", { name: "Edit transaction" });
    await expect(dialog.getByLabel("Amount")).toHaveValue("100000.00");
    await dialog.getByLabel("Amount").fill("2500");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: note })).toContainText("2,500");

    // CSV export of the current filter contains it, with plain amounts.
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    const { readFile } = await import("node:fs/promises");
    const csv = await readFile(await download.path(), "utf8");
    expect(csv).toContain(note);
    expect(csv).toMatch(new RegExp(`${note}.*2500\\.00`));

    // Delete, then Undo brings it back.
    await page.getByRole("row").filter({ hasText: note }).getByRole("button").first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("row").filter({ hasText: note })).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("Transaction restored")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: note })).toBeVisible();

    // Clean up.
    await page.getByRole("row").filter({ hasText: note }).getByRole("button").first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("row").filter({ hasText: note })).toHaveCount(0);
  });

  test("transfer leaves money in and out unchanged", async ({ page }, info) => {
    test.skip(info.project.name === "pixel-7", "desktop covers the table flow");
    await settle(page);
    const inBefore = await stat(page, "Money in").textContent();
    const outBefore = await stat(page, "Money out").textContent();
    const note = uniq("xfer");
    const dialog = await openQuickAdd(page);
    await dialog.getByRole("tab", { name: "Transfer" }).click();
    await dialog.getByLabel("Amount").fill("100000");
    await dialog.getByLabel("From wallet").selectOption({ index: 1 });
    await dialog.getByLabel("To wallet").selectOption({ index: 2 });
    await dialog.getByLabel("Note").fill(note);
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByText(/^Transferred /).first()).toBeVisible();
    await findByNote(page, note);
    await expect(page.getByRole("row").filter({ hasText: note })).toBeVisible();
    await page.goto("/");
    await settle(page);
    expect(await stat(page, "Money in").textContent()).toBe(inBefore);
    expect(await stat(page, "Money out").textContent()).toBe(outBefore);
    await deleteByNote(page, note);
  });

  test("n opens Quick Add", async ({ page }, info) => {
    test.skip(info.project.name === "pixel-7", "keyboard shortcut");
    await settle(page);
    await expect(async () => {
      await page.keyboard.press("n");
      await expect(page.getByRole("dialog", { name: "Add transaction" })).toBeVisible({
        timeout: 1500,
      });
    }).toPass({ timeout: 15_000 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("categories report renders and exports CSV", async ({ page }) => {
    await page.goto("/reports");
    await page.getByRole("link", { name: /Spending by category/ }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Spending by category" }),
    ).toBeVisible();
    await settle(page);
    const table = page.getByRole("table", { name: "Report data" });
    await expect(table.getByRole("columnheader", { name: "Category" })).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;
    const { readFile } = await import("node:fs/promises");
    const csv = await readFile(await download.path(), "utf8");
    expect(csv).toContain("Category,Amount");
  });

  test("cash flow report renders", async ({ page }) => {
    await page.goto("/reports/cash-flow");
    await expect(page.getByRole("heading", { level: 1, name: "Cash flow" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Saved %" })).toBeVisible();
  });

  const pages = [
    "/",
    "/transactions",
    "/reports",
    "/reports/categories",
    "/reports/cash-flow",
    "/bills",
    "/loans",
    "/plan",
    "/net-worth",
  ];
  for (const route of pages) {
    for (const scheme of ["light", "dark"] as const) {
      test(`${route} has no axe violations (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await settle(page);
        const results = await new AxeBuilder({ page }).analyze();
        expect(
          results.violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 160)).join(" | ")}`,
          ),
        ).toEqual([]);
      });
    }
  }
});

test("a fresh account sees no household data: redirected to onboarding", async ({ page }) => {
  const email = `e2e-iso-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  for (const route of ["/", "/transactions", "/reports/categories"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/onboarding$/);
  }
});
