import { expect, test } from "@playwright/test";

// Placeholder journey until the web app exists: proves browsers reach the stack.
test("the hello endpoint answers in the browser", { tag: "@smoke" }, async ({ page }) => {
  const response = await page.goto("/hello");

  expect(response?.status()).toBe(200);
  expect(await response?.json()).toEqual({ service: "hello-service", message: "hello" });
});

test("the stack reports healthy", { tag: "@smoke" }, async ({ request }) => {
  const response = await request.get("/health");

  await expect(response).toBeOK();
  expect(await response.json()).toMatchObject({ status: "UP" });
});
