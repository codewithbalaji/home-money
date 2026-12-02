import { expect, type Page } from "@playwright/test";

export const PASSWORD = "correct-horse-battery";

export function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

export async function signUp(page: Page, tag: string) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(uniqueEmail(tag));
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding$/, { timeout: 20_000 });
}

/** Signs up a new user and creates a household through the onboarding UI. Returns the invite code. */
export async function signUpAndCreateHousehold(page: Page, tag: string): Promise<string> {
  await signUp(page, tag);
  await page.getByRole("button", { name: /Create a household/ }).click();
  await expect(page.getByLabel("Country")).toHaveValue("IN");
  await page.getByLabel("Household name").fill("Our Home");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByRole("button", { name: "Create household" }).click();
  await expect(page.getByRole("heading", { name: "Your wallets" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  const code = page.getByTestId("invite-code");
  await expect(code).toBeVisible();
  const text = (await code.textContent())?.trim() ?? "";
  await page.getByRole("link", { name: "Go to Overview" }).click();
  await expect(page).toHaveURL(/\/$/);
  return text;
}

export async function joinWithCode(page: Page, tag: string, code: string, name: string) {
  await signUp(page, tag);
  await page.getByRole("button", { name: /Join with a code/ }).click();
  await page.getByLabel("Invite code").fill(code);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Join household" }).click();
}
