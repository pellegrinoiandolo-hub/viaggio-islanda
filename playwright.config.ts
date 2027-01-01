import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4179', viewport: { width: 1280, height: 800 }, colorScheme: 'light', timezoneId: 'Europe/Rome', locale: 'it-IT',
    // una richiesta ancora in volo alla fine di una prova sfugge al server finto: il browser stesso non deve raggiungere la rete
    launchOptions: { args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] } },
  webServer: { command: 'npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179' },
})
