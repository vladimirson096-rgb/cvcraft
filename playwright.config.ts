import { chromium, defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// E2E_BASE_URL=https://… runs the suite against a deployed build instead of a local server
const REMOTE = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: REMOTE || `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: REMOTE
    ? undefined
    : {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    // local PDF export uses the same Chromium as the tests
    env: { CHROME_EXECUTABLE_PATH: process.env.CHROME_EXECUTABLE_PATH || chromium.executablePath() },
    timeout: 120_000,
      },
});
