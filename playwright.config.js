import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4179', viewport: { width: 1440, height: 900 }, colorScheme: 'light',
    // a request still in flight when a test ends escapes the fake server: the browser itself must not reach the network
    launchOptions: { args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] } },
  webServer: { command: 'npx vite preview --port 4179 --strictPort', url: 'http://localhost:4179' },
})
