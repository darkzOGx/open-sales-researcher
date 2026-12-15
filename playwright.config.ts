import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const chrome =
  process.env.OSR_BROWSER ||
  (existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : undefined)
const baseURL = 'http://127.0.0.1:4391'
export default defineConfig({
  testDir: './ui-tests',
  testIgnore: 'demo.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 15000,
  reporter: 'list',
  use: {
    baseURL,
    channel: chrome,
    viewport: { width: 1440, height: 950 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node dist/index.js serve',
    url: baseURL,
    env: { PORT: '4391', OSR_DB: ':memory:', OPENAI_API_KEY: '' },
    reuseExistingServer: false,
  },
})
