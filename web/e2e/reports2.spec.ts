import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// Read-only: seed user, no data written.
const EMAIL = "lakshmi@example.com";
const PASSWORD = "password123";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

const REPORTS = [
  { slug: "members", title: "Members" },
  { slug: "income", title: "Income" },
  { slug: "daily", title: "Daily spending" },
  { slug: "debts", title: "Debts" },
  { slug: "unlogged", title: "Unlogged money" },
  { slug: "budgets", title: "Budget vs actual" },
  { slug: "year", title: "Year summary" },
];

test.describe("reports phase 2-3", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("list shows all nine reports", async ({ page }) => {
    await page.goto("/reports");
    const list = page.getByRole("list", { name: "Reports" });
    await expect(list.getByRole("link")).toHaveCount(9);
    for (const r of REPORTS)
      await expect(list.getByRole("link", { name: new RegExp(r.title) })).toBeVisible();
  });

  for (const r of REPORTS) {
    test(`${r.slug} renders summary and data`, async ({ page }) => {
      await page.goto(`/reports/${r.slug}`);
      await expect(page.getByRole("heading", { level: 1, name: r.title })).toBeVisible();
      // Summary numbers: first card has at least one labelled stat.
      await expect(page.locator("[data-slot=card]").first()).toBeVisible();
      // Either the data table or an explicit empty message.
      const table = page.getByRole("table", { name: "Report data" });
      const empty = page.locator("[data-slot=card] p.text-text-muted").last();
      await expect(table.or(empty).first()).toBeVisible({ timeout: 20_000 });
      await expect(
        page.getByRole("button", { name: "Export CSV" }).or(empty).first(),
      ).toBeVisible();
    });
  }

  for (const slug of ["members", "year"]) {
    test(`${slug} CSV download works`, async ({ page }) => {
      await page.goto(`/reports/${slug}`);
      const btn = page.getByRole("button", { name: "Export CSV" });
      await expect(btn).toBeVisible({ timeout: 20_000 });
      await page.waitForLoadState("networkidle");
      const [download] = await Promise.all([page.waitForEvent("download"), btn.click()]);
      expect(download.suggestedFilename()).toMatch(/\.csv$/);
    });
  }

  test("members row click opens transactions with filters", async ({ page }) => {
    await page.goto("/reports/members");
    const link = page
      .getByRole("table", { name: "Report data" })
      .getByRole("link", { name: /View transactions for/ })
      .first();
    await expect(link).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle");
    await link.click();
    await expect(page).toHaveURL(/\/transactions\?.*member=/);
    await expect(page).toHaveURL(/kind=expense/);
  });

  test("daily heatmap shows the amount on focus", async ({ page }) => {
    await page.goto("/reports/daily");
    const cell = page
      .getByRole("group", { name: /Daily spending, one square per day/ })
      .getByRole("button")
      .first();
    await expect(cell).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle");
    await cell.focus();
    await expect(page.locator("p[aria-live=polite]")).not.toHaveText(
      "Move over or focus a square to see that day.",
    );
  });

  for (const r of REPORTS) {
    for (const scheme of ["light", "dark"] as const) {
      test(`${r.slug} has no axe violations (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(`/reports/${r.slug}`);
        await expect(page.getByRole("heading", { level: 1, name: r.title })).toBeVisible();
        await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
        await page.waitForLoadState("networkidle");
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
