import { defineConfig } from '@playwright/test'

export default defineConfig({
  testMatch: '**/e2e/**/*.spec.ts',
})
