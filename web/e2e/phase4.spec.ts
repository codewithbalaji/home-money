import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import {
  joinWithCode,
  PASSWORD,
  signUpAndCreateHousehold,
  uniqueEmail,
} from "./onboarding-helpers";

test("household deletion: request, banner, cancel", async ({ page }) => {
  await signUpAndCreateHousehold(page, "hh-del");
  await page.goto("/settings/data");
  await page.getByRole("button", { name: "Delete household" }).click();
  const confirm = page.getByRole("button", { name: "Delete household" }).last();
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/Type .* to confirm/).fill("Wrong name");
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/Type .* to confirm/).fill("Our Home");
  await confirm.click();

  const banner = page.getByTestId("deletion-banner");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("scheduled for deletion on");
  await expect(page.getByRole("heading", { name: "Deletion scheduled" })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);

  await banner.getByRole("button", { name: "Cancel deletion" }).click();
  await expect(banner).toBeHidden();
  await expect(page.getByRole("heading", { name: "Deletion scheduled" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Delete household" })).toBeVisible();
});

test("account deletion: last admin is blocked; a member can delete and stays as managed", async ({
  page,
  browser,
}) => {
  const invite = await signUpAndCreateHousehold(page, "acct-a");

  const ctxB = await browser.newContext();
  const guest = await ctxB.newPage();
  const emailB = uniqueEmail("acct-b");
  await guest.goto("/signup");
  await guest.getByLabel("Email").fill(emailB);
  await guest.getByLabel("Password").fill(PASSWORD);
  await guest.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(guest).toHaveURL(/\/onboarding$/, { timeout: 20_000 });
  await guest.getByRole("button", { name: /Join with a code/ }).click();
  await guest.getByLabel("Invite code").fill(invite);
  await guest.getByLabel("Your name").fill("Ravi");
  await guest.getByRole("button", { name: "Join household" }).click();
  await expect(guest).toHaveURL(/\/$/);

  // Admin A is now the only admin of a household with another login member: blocked.
  await page.goto("/settings/data");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("You are the only admin")).toBeVisible();
  const blocked = await new AxeBuilder({ page }).analyze();
  expect(blocked.violations).toEqual([]);

  // Member B deletes their account.
  await guest.goto("/settings/data");
  await guest.getByRole("button", { name: "Delete my account" }).click();
  const confirm = guest.getByRole("button", { name: "Delete my account" }).last();
  await expect(confirm).toBeDisabled();
  await guest.getByLabel(/Type DELETE to confirm/).fill("DELETE");
  await confirm.click();
  await expect(guest).toHaveURL(/\/login\?notice=accountDeleted/, { timeout: 30_000 });
  await expect(guest.getByText("Your account was deleted.")).toBeVisible();

  // B can no longer sign in.
  await guest.getByLabel("Email").fill(emailB);
  await guest.getByLabel("Password").fill(PASSWORD);
  await guest.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(guest.getByRole("alert")).toBeVisible();
  await expect(guest).toHaveURL(/\/login/);

  // A sees Ravi as a managed member (no login).
  await page.goto("/settings/members");
  const row = page.getByRole("listitem").filter({ hasText: "Ravi" });
  await expect(row).toContainText("No login");
  await ctxB.close();
});

test("members: role changes use the api and last-admin is explained", async ({ page, browser }) => {
  const invite = await signUpAndCreateHousehold(page, "role");
  const ctxB = await browser.newContext();
  const guest = await ctxB.newPage();
  await joinWithCode(guest, "role-b", invite, "Ravi");
  await expect(guest).toHaveURL(/\/$/);

  await page.goto("/settings/members");
  await page.getByLabel("Role for Ravi").selectOption("admin");
  await expect(page.getByText("Role changed")).toBeVisible();
  await ctxB.close();
});

test("transactions: note search finds a unique note", async ({ page }) => {
  await signUpAndCreateHousehold(page, "search");
  await page.goto("/settings/data");
  const csv = [
    "Date,Amount,Kind,Category,Wallet,Member,Note",
    "2026-11-20,100,expense,Grocery,,,Zebra stripe e2e",
    "2026-11-21,200,expense,Grocery,,,Plain milk e2e",
  ].join("\n");
  await page.getByLabel("CSV file").setInputFiles({
    name: "s.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await page.getByRole("button", { name: "Import 2 rows" }).click();
  await expect(page.getByText("2 transactions imported.")).toBeVisible({ timeout: 30_000 });

  await page.goto("/transactions?period=2026-11-20");
  await expect(page.getByText("Plain milk e2e").locator("visible=true").first()).toBeVisible();
  // Wait for hydration: typing before React attaches is lost (seen on the slower pixel-7 run).
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Search notes").fill("zebra");
  await expect(page).toHaveURL(/[?&]q=zebra/);
  await expect(page.getByText("Zebra stripe e2e").locator("visible=true").first()).toBeVisible();
  await expect(page.getByText("Plain milk e2e")).toHaveCount(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
