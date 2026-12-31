import { existsSync } from 'node:fs'
import { defineConfig, devices, webkit } from '@playwright/test'

// Lokal das installierte Chrome, in GitHub das von Playwright geladene Chromium.
const chrome = { channel: process.env.CI ? undefined : 'chrome' }
// Safari-Technik wie auf dem iPhone, lokal nur nach „npx playwright install webkit“
const safari = !!process.env.CI || existsSync(webkit.executablePath())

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
  },
  projects: [
    { name: 'handy', use: { ...devices['Pixel 7'], ...chrome } },
    { name: 'computer', use: { viewport: { width: 1280, height: 800 }, ...chrome } },
    ...(safari ? [{ name: 'iphone', use: { ...devices['iPhone 15'] } }] : []),
  ],
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4180 --strictPort',
    url: 'http://127.0.0.1:4180',
    reuseExistingServer: false,
  },
})
