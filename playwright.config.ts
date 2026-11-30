import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/preview.mjs --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173/registry.json',
    reuseExistingServer: !process.env.CI,
  },
})
