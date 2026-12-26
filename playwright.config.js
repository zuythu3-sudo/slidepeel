import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4193'
const edge =
  process.platform === 'win32' && !process.env.CI
    ? [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
        .filter(Boolean)
        .map((root) => join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
        .find(existsSync)
    : undefined

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    serviceWorkers: 'block',
    launchOptions: { executablePath: edge },
  },
  webServer: {
    command: 'npm run preview -- --port 4193 --strictPort --bypass-lock',
    url: baseURL,
  },
})
