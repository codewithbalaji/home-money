import { expect, test } from "@playwright/test";

import { signUpAndCreateHousehold } from "./onboarding-helpers";

// Run with its own server: E2E_PORT=3205 pnpm exec playwright test e2e/tamil.spec.ts
test("choosing Tamil in preferences switches the UI and <html lang>", async ({ page }) => {
  await signUpAndCreateHousehold(page, "tamil");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.goto("/settings/preferences");
  await page.getByLabel("Language").selectOption("ta");
  await expect(page.getByText("Saved").first()).toBeVisible();

  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ta");
  await expect(page.getByRole("heading", { name: "மேலோட்டம்" })).toBeVisible();

  // Back to English so the preference round-trips.
  await page.goto("/settings/preferences");
  await page.getByLabel("மொழி").selectOption("en");
  await expect(page.getByText("சேமிக்கப்பட்டது").first()).toBeVisible();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
});
