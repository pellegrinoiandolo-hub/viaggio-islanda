import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4179', viewport: { width: 1440, height: 900 }, colorScheme: 'light' },
  webServer: { command: 'npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179' },
})
