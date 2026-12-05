import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Headless Chromium has no GPU; SwiftShader gives it a software WebGL context.
const launchOptions = {
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

export default defineConfig({
  testDir: 'tests/scenarios',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  // channel 'chromium' selects the new headless mode: unlike the old headless shell it
  // implements pointer lock properly, which the desktop mouse-look controls rely on.
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chromium', launchOptions, trace: 'retain-on-failure' },
  // Scenarios run against the production build so `npm run e2e` also proves the build works.
  webServer: {
    command: `VITE_TEST_HOOK=1 npm run build && npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'desktop',
      testMatch: /(desktop|expedition)\.spec\.js/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
    { name: 'mobile', testMatch: /mobile\.spec\.js/, use: { ...devices['Pixel 7'] } },
  ],
});
