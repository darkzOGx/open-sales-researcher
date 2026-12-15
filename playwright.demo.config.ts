import { defineConfig } from '@playwright/test'
import local from './playwright.config.js'

const baseURL = 'http://127.0.0.1:4392/open-sales-researcher/'
export default defineConfig({
  ...local,
  testIgnore: [],
  testMatch: 'demo.spec.ts',
  use: { ...local.use, baseURL },
  webServer: {
    command: 'vite preview --mode demo --host 127.0.0.1 --port 4392 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
})
