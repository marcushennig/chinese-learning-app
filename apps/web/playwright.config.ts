import { defineConfig, devices } from '@playwright/test'

// Prüft die fertig gebaute App. Anmeldung und Server werden in den Tests nachgestellt.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: 3,
  use: {
    baseURL: 'http://127.0.0.1:4180',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    // Lokal das installierte Chrome, in GitHub das von Playwright geladene Chromium
    channel: process.env.CI ? undefined : 'chrome',
  },
  projects: [
    { name: 'handy', use: { ...devices['Pixel 7'] } },
    { name: 'computer', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4180 --strictPort',
    url: 'http://127.0.0.1:4180',
    reuseExistingServer: false,
  },
})
