import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

test("preferences persist after reload", async ({ page }) => {
  await signUpAndCreateHousehold(page, "prefs");
  await page.goto("/settings/preferences");
  await page.getByLabel("Date format").selectOption("YMD_ISO");
  await expect(page.getByText("Saved").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Date format")).toHaveValue("YMD_ISO");
});

test("profile, household, wallets and categories pages work for an admin", async ({ page }) => {
  await signUpAndCreateHousehold(page, "admin-pages");

  await page.goto("/settings");
  await page.getByLabel("Display name").fill("Asha K");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved").first()).toBeVisible();

  await page.goto("/settings/household");
  await page.getByLabel("Household name").fill("Family Home");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Household name")).toHaveValue("Family Home");

  await page.goto("/settings/wallets");
  await page.getByLabel("Name").fill("Savings");
  await page.getByRole("button", { name: "Add wallet" }).click();
  await expect(page.getByRole("button", { name: "Edit Savings" })).toBeVisible();

  await page.goto("/settings/categories");
  await page.getByLabel("Name").first().fill("Pets");
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByRole("button", { name: "Edit Pets" })).toBeVisible();
});

const ROUTES = [
  "/settings",
  "/settings/preferences",
  "/settings/notifications",
  "/settings/household",
  "/settings/members",
  "/settings/wallets",
  "/settings/categories",
  "/settings/data",
];

for (const scheme of ["light", "dark"] as const) {
  test(`settings pages have no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await signUpAndCreateHousehold(page, `axe-${scheme}`);
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        JSON.stringify(results.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])),
        route,
      ).toBe("[]");
    }
  });
}
