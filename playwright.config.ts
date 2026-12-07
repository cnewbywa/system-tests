import { defineConfig, devices } from "@playwright/test";

// The same suite runs against either implementation: start its stack, then point here.
const baseURL = process.env.BASE_URL ?? "https://app.localtest.me";
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    // The local stack signs its certificate with its own authority, which browsers do not know.
    ignoreHTTPSErrors: new URL(baseURL).hostname.endsWith(".localtest.me"),
    locale: "en-GB",
    testIdAttribute: "data-testid",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
