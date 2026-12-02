import { expect, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

test("balance check: compare, see the gap, book it as Unlogged spend", async ({ page }) => {
  await signUpAndCreateHousehold(page, "balance");
  await page.goto("/settings/wallets");
  await page.getByLabel("Name").fill("Test purse");
  await page.getByLabel("Opening balance").last().fill("1000");
  await page.getByRole("button", { name: "Add wallet" }).click();
  await expect(page.getByRole("button", { name: "Edit Test purse" })).toBeVisible();

  await page.getByRole("button", { name: "Check balance Test purse" }).click();
  const dialog = page.getByRole("dialog", { name: "Check balance: Test purse" });
  await dialog.getByLabel("What it holds now").fill("700");
  await dialog.getByRole("button", { name: "Compare" }).click();
  await expect(dialog.getByText("Records say")).toBeVisible();
  await expect(dialog.getByText("₹1,000")).toBeVisible();
  await expect(dialog.getByText("₹300", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/Money is missing/)).toBeVisible();

  await dialog.getByRole("button", { name: "Book as Unlogged spend" }).click();
  await expect(dialog.getByText("Booked as Unlogged spend.")).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  const recent = page.getByRole("list", { name: "Recent balance checks" });
  await expect(recent).toContainText("Test purse");
  await expect(recent).toContainText("Booked");

  // The wallet now shows the counted balance.
  await page.reload();
  await expect(page.getByText("₹700").first()).toBeVisible();
});
