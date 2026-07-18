import { test, expect, _electron as electron, ElectronApplication, Page } from '@playwright/test'
import { createRequire } from 'module'
import { join } from 'path'

const require = createRequire(import.meta.url)
const electronPath = require('electron') as string

let app: ElectronApplication
let page: Page

test.beforeAll(async () => {
  app = await electron.launch({
    executablePath: electronPath,
    args: [join(__dirname, '..')],
    env: {
      ...process.env,
      NODE_ENV: 'test',
      ELECTRON_DISABLE_SECURITY_WARNINGS: 'true'
    }
  })
  page = await app.firstWindow({ timeout: 60_000 })
  await page.waitForLoadState('domcontentloaded')
})

test.afterAll(async () => {
  await app?.close()
})

test('app boots and editor is visible', async () => {
  await expect(page.locator('.ProseMirror, [contenteditable="true"]').first()).toBeVisible({
    timeout: 30_000
  })
})

test('settings modal opens via shortcut', async () => {
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+,' : 'Control+,')
  const modal = page.getByText(/Settings|Groq|API key/i).first()
  await expect(modal).toBeVisible({ timeout: 10_000 })
})
