import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
}

test("add a loan, record a payment: outstanding drops and the what-if answers", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await signUpAndCreateHousehold(page, "loans");
  await page.goto("/loans");
  await expect(page.getByRole("heading", { level: 1, name: "Loans" })).toBeVisible();
  await settle(page);

  await page.getByRole("button", { name: "Add loan" }).click();
  const add = page.getByRole("dialog", { name: "Add loan" });
  await add.getByLabel("Name").fill("E2E Home loan");
  await add.getByLabel("Amount borrowed").fill("100000");
  await add.getByLabel("Rate (% a year)").fill("12");
  await add.getByLabel("EMI").fill("10000");
  await add.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Loan added")).toBeVisible();

  const card = page.getByTestId("loan-card").filter({ hasText: "E2E Home loan" });
  await expect(card).toContainText("₹1,00,000");
  await card.getByRole("link", { name: "E2E Home loan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "E2E Home loan" })).toBeVisible();
  await settle(page);

  await page.getByRole("button", { name: "Record payment" }).click();
  const pay = page.getByRole("dialog", { name: /Record payment for E2E Home loan/ });
  await expect(pay.getByLabel("Amount paid")).toHaveValue("10000.00");
  await expect(pay.getByLabel("Interest")).toHaveValue("1000.00");
  await expect(pay.getByLabel("Principal")).toHaveValue("9000.00");
  await pay.getByLabel("Interest", { exact: true }).fill("900");
  await expect(pay.getByLabel("Principal")).toHaveValue("9100.00");
  await pay.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Payment recorded")).toBeVisible();

  await expect(page.getByText("₹90,900").first()).toBeVisible(); // 1,00,000 - 9,100 principal
  const rows = page.getByRole("region", { name: "Payments" }).getByRole("row");
  await expect(rows).toHaveCount(2); // header + one payment

  await page.getByLabel("Extra each month").fill("5000");
  await expect(page.getByTestId("whatif-sentence")).toContainText(
    /Closed by [A-Z][a-z]{2} \d{4} if you add ₹5,000\/month/,
  );
});

test.describe("seed household (read only)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("lakshmi@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("shows the loans, EMI totals and the gold loan auction countdown", async ({ page }) => {
    await page.goto("/loans");
    await expect(page.getByText("Total outstanding")).toBeVisible();
    await expect(page.getByText("Monthly EMIs")).toBeVisible();
    expect(await page.getByTestId("loan-card").count()).toBeGreaterThanOrEqual(4);
    await expect(page.getByText(/^auction in \d+ days?$/)).toBeVisible();
    await expect(page.getByText(/^Pledged: /)).toBeVisible();
  });

  test("detail page of the gold loan has chart, payments and what-if", async ({ page }) => {
    await page.goto("/loans");
    const gold = page.getByTestId("loan-card").filter({ hasText: /auction in/ });
    await gold.getByRole("link").first().click();
    await expect(page.getByRole("heading", { name: "What if I pay more?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Outstanding over time" })).toBeVisible();
    await expect(page.getByText(/^auction in \d+ days?$/)).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`/loans and a loan page have no axe violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/loans");
      await expect(page.getByTestId("loan-card").first()).toBeVisible();
      await settle(page);
      const check = async () => {
        const results = await new AxeBuilder({ page }).analyze();
        expect(
          results.violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 160)).join(" | ")}`,
          ),
        ).toEqual([]);
      };
      await check();
      await page.getByTestId("loan-card").first().getByRole("link").first().click();
      await expect(page.getByRole("heading", { name: "What if I pay more?" })).toBeVisible();
      await settle(page);
      await check();
    });
  }
});
