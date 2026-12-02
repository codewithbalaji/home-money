import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { joinWithCode, signUp, signUpAndCreateHousehold } from "./onboarding-helpers";

test("create a household (India) and land on the app", async ({ page }) => {
  const code = await signUpAndCreateHousehold(page, "create");
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  await expect(page.locator("#main")).toBeVisible();
  // A member who finished onboarding is sent away from /onboarding.
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/$/);
});

test("join with a code: friendly errors, then success; non-admin cannot edit household", async ({
  page,
  browser,
}) => {
  const code = await signUpAndCreateHousehold(page, "admin");

  // Admin creates a second invite from Settings, Members.
  await page.goto("/settings/members");
  await page.getByRole("button", { name: "Create invite code" }).click();
  await expect(page.getByTestId("invite-code").first()).toBeVisible();
  const codes = await page.getByTestId("invite-code").allTextContents();
  expect(codes.length).toBeGreaterThanOrEqual(1);
  const invite = codes[0]?.trim() ?? code;

  const ctx = await browser.newContext();
  const guest = await ctx.newPage();
  await signUp(guest, "guest");
  await guest.getByRole("button", { name: /Join with a code/ }).click();
  await guest.getByLabel("Your name").fill("Ravi");
  await guest.getByLabel("Invite code").fill("AAAAAA");
  await guest.getByRole("button", { name: "Join household" }).click();
  await expect(guest.getByRole("alert").filter({ hasText: "does not match" })).toBeVisible();
  await guest.getByLabel("Invite code").fill(invite.toLowerCase());
  await guest.getByRole("button", { name: "Join household" }).click();
  await expect(guest).toHaveURL(/\/$/);

  // Reused code.
  const ctx2 = await browser.newContext();
  const third = await ctx2.newPage();
  await joinWithCode(third, "third", invite, "Meena");
  await expect(third.getByRole("alert").filter({ hasText: "already used" })).toBeVisible();

  // Non-admin: household page is read-only.
  await guest.goto("/settings/household");
  await expect(guest.getByText("Only admins can change")).toBeVisible();
  await expect(guest.getByLabel("Household name")).toBeDisabled();
  await expect(guest.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  await guest.goto("/settings/members");
  await expect(guest.getByRole("button", { name: "Create invite code" })).toHaveCount(0);
  await ctx.close();
  await ctx2.close();
});

for (const scheme of ["light", "dark"] as const) {
  test(`onboarding screens have no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await signUp(page, `axe-${scheme}`);
    let results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
    await page.getByRole("button", { name: /Create a household/ }).click();
    await page.getByText("More options").click();
    results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
