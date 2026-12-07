// Phase 1's journey: sign up, turn on MFA, sign in with it through the BFF, see the own profile.
// The sign-in pages are the identity provider's, so they are found by Keycloak's own ids.
import { randomBytes } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { expectAccessible } from "./support/accessibility.ts";
import { appUrl, deleteUser, emailedLink } from "./support/stack.ts";
import { authenticator } from "./support/totp.ts";

// The username becomes the handle, and profiles stay: every test needs a new one.
let username: string;
let email: string;
let password: string;

test.beforeEach(() => {
  username = `e2e${randomBytes(6).toString("hex")}`;
  email = `${username}@example.test`;
  password = `Pw1-${randomBytes(12).toString("hex")}`;
});

test.afterEach(async ({ request }) => {
  await deleteUser(request, username);
});

async function register(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in or register" }).click();
  await page.getByRole("link", { name: "Register" }).click();
  await page.locator("#username").fill(username);
  await page.locator("#email").fill(email);
  await page.locator("#firstName").fill("End");
  await page.locator("#lastName").fill("Toend");
  await page.getByRole("button", { name: "Register" }).click();
}

// The password is chosen only after the address has been confirmed.
async function choosePassword(page: Page): Promise<void> {
  await page.locator("#password-new").fill(password);
  await page.locator("#password-confirm").fill(password);
  await page.getByRole("button", { name: "Submit" }).click();
}

// A wide screen shows the action as a button; a narrow one puts it in a menu beside the heading.
async function setUpAuthenticator(page: Page): Promise<void> {
  const heading = page.getByRole("heading", { name: "Authenticator application" });
  await expect(heading).toBeVisible();
  const button = page.getByTestId("otp/create");
  if (await button.isVisible()) {
    await button.click();
  } else {
    await heading.locator("xpath=../..").getByRole("button").click();
    await page.getByRole("menuitem", { name: "Set up Authenticator application" }).click();
  }
}

async function enableAuthenticator(page: Page) {
  await page.getByRole("link", { name: "Account and sign-in security" }).click();
  // On a narrow screen the account pages keep their menu behind a button.
  await expect(page.getByRole("heading", { name: "Personal info" })).toBeVisible();
  const security = page.getByTestId("accountSecurity");
  if (!(await security.isVisible())) {
    await page.getByRole("button", { name: "navigation" }).click();
  }
  await security.click();
  await page.getByTestId("account-security/signing-in").click();
  await setUpAuthenticator(page);
  await page.locator("#mode-manual").click();
  const app = authenticator(await page.locator("#kc-totp-secret-key").innerText());
  await page.locator("#totp").fill(await app.code());
  await page.locator("#userLabel").fill("Test authenticator");
  await page.locator("#saveTOTPBtn").click();
  await expect(page.getByText("Test authenticator")).toBeVisible();
  return app;
}

test("sign up, turn on MFA, sign in with it and see the own profile", { tag: "@smoke" }, async ({
  page,
  browser,
  request,
}) => {
  // Waiting for the authenticator's next code can take half a minute.
  test.setTimeout(120_000);

  const app = await test.step("register and confirm the email address", async () => {
    await register(page);
    await page.goto(await emailedLink(request, email));
    await choosePassword(page);
    await expect(page.getByText(`Signed in as ${username}`)).toBeVisible();
    await expectAccessible(page);
    return enableAuthenticator(page);
  });

  // A new browser: no session at the app and none at the identity provider.
  const context = await browser.newContext();
  const other = await context.newPage();

  await test.step("sign in elsewhere with the password and a code", async () => {
    await other.goto(appUrl);
    await other.getByRole("link", { name: "Sign in or register" }).click();
    await other.locator("#username").fill(username);
    await other.locator("#password").fill(password);
    await other.locator("#kc-login").click();

    // The password alone must not be enough.
    await expect(other.locator("#otp")).toBeVisible();
    expect((await context.request.get(`${appUrl}/api/session`)).status()).toBe(401);
    await other.locator("#otp").fill(await app.code());
    await other.locator("#kc-login").click();

    await expect(other.getByText(`Signed in as ${username}`)).toBeVisible();
    await other.getByRole("link", { name: "Your profile" }).click();
    await expect(other.getByRole("heading", { name: "Your profile" })).toBeVisible();
    await expect(other.getByText(`@${username}`)).toBeVisible();
    await expect(other.getByRole("textbox", { name: "Display name" })).toHaveValue(username);
    await expectAccessible(other);

    // The browser holds a session cookie it cannot read, and no token anywhere.
    expect(await other.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length])).toEqual([
      "",
      0,
      0,
    ]);
  });

  await test.step("sign out, and be asked who you are again", async () => {
    await other.getByRole("button", { name: "Sign out" }).click();
    const signIn = other.getByRole("link", { name: "Sign in or register" });
    await expect(signIn).toBeVisible();
    expect((await context.request.get(`${appUrl}/api/session`)).status()).toBe(401);

    // The identity provider's session has ended too. A name to type, not only a password: a
    // provider that merely re-confirms a live session already knows the name.
    await signIn.click();
    await expect(other.locator("#username")).toBeVisible();
    await expect(other.locator("#password")).toBeVisible();
  });
  await context.close();
});
