import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

const iso = (offsetDays: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
}

test("add a bill, mark it paid: next due advances and the expense shows up", async ({ page }) => {
  test.setTimeout(120_000);
  await signUpAndCreateHousehold(page, "bills");
  await page.goto("/bills");
  await expect(page.getByRole("heading", { level: 1, name: "Bills" })).toBeVisible();
  await settle(page);

  await page.getByRole("button", { name: "Add bill" }).first().click();
  const add = page.getByRole("dialog", { name: "Add bill" });
  await add.getByLabel("Name").fill("E2E Electricity");
  await add.getByLabel("Amount", { exact: true }).fill("1500");
  await add.getByLabel("Category").selectOption({ index: 1 });
  await add.getByLabel("Next due").fill(iso(2));
  await add.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Bill added")).toBeVisible();

  const week = page
    .getByRole("region", { name: /Due this week/ })
    .or(page.locator("section", { has: page.getByRole("heading", { name: /Due this week/ }) }));
  const row = week.getByTestId("bill-row").filter({ hasText: "E2E Electricity" });
  await expect(row).toBeVisible();
  await expect(row.getByText(/^in \d days?$|^due today$/)).toBeVisible();

  await row.getByRole("button", { name: "Mark paid" }).click();
  const paid = page.getByRole("dialog", { name: /Mark E2E Electricity paid/ });
  await expect(paid.getByLabel("Amount paid")).toHaveValue("1500.00");
  await paid.getByLabel("Note").fill("e2e-bill-paid");
  await paid.getByRole("button", { name: "Mark paid" }).click();
  await expect(page.getByText(/Paid · next due/)).toBeVisible();

  // Monthly bill: moved about a month ahead, so it is now under "Later".
  const later = page.locator("section", { has: page.getByRole("heading", { name: /Later/ }) });
  await expect(later.getByTestId("bill-row").filter({ hasText: "E2E Electricity" })).toBeVisible();

  await page.goto(`/transactions?q=${encodeURIComponent("e2e-bill-paid")}`);
  await expect(page.getByText("e2e-bill-paid").locator("visible=true").first()).toBeVisible();
});

test("a bill can be deactivated and deleted", async ({ page }) => {
  test.setTimeout(120_000);
  await signUpAndCreateHousehold(page, "bills-del");
  await page.goto("/bills");
  await settle(page);
  await page.getByRole("button", { name: "Add bill" }).first().click();
  const add = page.getByRole("dialog", { name: "Add bill" });
  await add.getByLabel("Name").fill("E2E Temp");
  await add.getByLabel("Amount", { exact: true }).fill("99");
  await add.getByLabel("Category").selectOption({ index: 1 });
  await add.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Bill added")).toBeVisible();

  await page.getByRole("button", { name: "Edit E2E Temp" }).click();
  await page
    .getByRole("dialog", { name: "Edit bill" })
    .getByRole("button", { name: "Deactivate" })
    .click();
  await expect(page.getByText("E2E Temp deactivated")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Deactivated/ })).toBeVisible();

  await page.getByRole("button", { name: "Edit E2E Temp" }).click();
  const edit = page.getByRole("dialog", { name: "Edit bill" });
  await edit.getByRole("button", { name: "Delete" }).click();
  await edit.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByText("E2E Temp deleted")).toBeVisible();
  await expect(page.getByTestId("bill-row")).toHaveCount(0);
});

test.describe("seed household (read only)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("lakshmi@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("lists the seeded bills with due badges", async ({ page }) => {
    await page.goto("/bills");
    await expect(page.getByTestId("bill-row").first()).toBeVisible();
    expect(await page.getByTestId("bill-row").count()).toBeGreaterThanOrEqual(6);
    await expect(
      page.getByText(/^(in \d+ days?|due today|overdue \d+ days?)$/).first(),
    ).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`/bills has no axe violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/bills");
      await expect(page.getByTestId("bill-row").first()).toBeVisible();
      await settle(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.map(
          (v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 160)).join(" | ")}`,
        ),
      ).toEqual([]);
    });
  }
});
