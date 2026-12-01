import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const PASSWORD = "correct-horse-battery";

function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

async function fillAndSubmit(page: Page, email: string, button: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: button, exact: true }).click();
}

test.describe("signed out", () => {
  test("app routes redirect to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login$/);
  });

  for (const route of ["/login", "/signup"] as const) {
    for (const scheme of ["light", "dark"] as const) {
      test(`${route} has no axe violations (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }

  test("shows inline validation errors", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill("nope");
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  });

  test("wrong password shows an alert", async ({ page }) => {
    await page.goto("/login");
    await fillAndSubmit(page, uniqueEmail("nobody"), "Sign in");
    await expect(page.getByRole("alert").filter({ hasText: "not right" })).toBeVisible();
  });
});

test("sign up, land on onboarding, sign out, sign in again", async ({ page }) => {
  const email = uniqueEmail("flow");

  await page.goto("/signup");
  await fillAndSubmit(page, email, "Create account");
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Set up your household" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await fillAndSubmit(page, email, "Sign in");
  await expect(page).toHaveURL(/\/onboarding$/);
});
