import { chromium, firefox, webkit, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const url = pathToFileURL(resolve('dist/Mimo.html')).href
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'

// Firefox on macOS can require an existing profile before headless startup.
async function launch(type) {
  if (type === firefox && process.platform === 'darwin') {
    const home = mkdtempSync(tmpdir() + '/mimo-ff-')
    const folder = home + '/Library/Application Support/Firefox/Profiles/test.default'
    mkdirSync(folder, { recursive: true })
    const context = await firefox.launchPersistentContext(folder, {
      env: {
        ...process.env,
        HOME: home,
        CFFIXED_USER_HOME: home,
        XRE_PROFILE_PATH: folder,
        XRE_PROFILE_LOCAL_PATH: folder,
      },
      viewport: { width: 1260, height: 860 },
    })
    return {
      version: () => context.browser().version(),
      newPage: () => context.newPage(),
      close: () => context.close(),
    }
  }
  return type.launch()
}

for (const type of [chromium, webkit, firefox]) {
  const browser = await launch(type)
  const errors = []
  try {
    const page = await browser.newPage({ viewport: { width: 1260, height: 860 } })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    page.on('request', (request) => {
      if (/^http/.test(request.url())) errors.push(request.url())
    })
    page.setDefaultTimeout(5500)
    await page.context().setOffline(true)
    await page.goto(url)
    await expect(page.locator('.family canvas')).toHaveCount(7)
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: 'Shuffle cast' }).click()
    await page.waitForTimeout(850)
    const visibleNames = await page.locator('.member-name').evaluateAll(
      (nodes) =>
        nodes.filter((node) => {
          const bounds = node.getBoundingClientRect()
          return (
            bounds.bottom <= innerHeight && bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth
          )
        }).length,
    )
    expect(visibleNames).toBe(7)
    await page.locator('.wall-face[data-mood="Love"]').first().click()
    await expect(page.locator('.wall-response')).toContainText('Love')
    await page.locator('.home-assistant .suggestions button').first().click()
    await expect(page.locator('.assistant-live canvas')).toHaveAccessibleName('Mimo, thinking')
    await expect(page.locator('.state-code code')).toContainText('mimo.setState("processing")')
    await page.locator('.word-key.key-3').click()
    await expect(page.locator('.word-key.key-3')).toHaveClass(/awake/)
    await page.getByRole('button', { name: 'Back to top' }).click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    await page.locator('.hero a[href="#studio"]').click()
    await page.locator('.stage canvas').waitFor()
    await page.getByRole('button', { name: 'Capsule', exact: true }).click()
    await page.getByRole('button', { name: 'Plum', exact: true }).click()
    await page.waitForTimeout(500)
    const visible = await page.locator('.stage canvas').evaluate((c) => {
      const ctx = c.getContext('2d')
      return ctx.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data[3]
    })
    expect(visible).toBeGreaterThan(0)
    await page.locator('.header-export').click()
    await page.locator('dialog[open] .mx-code').waitFor()
    await page.getByLabel('Export format').selectOption('js')
    await page.getByLabel('Starting expression').selectOption('happy')
    await expect(page.locator('dialog pre')).toContainText('"expression": "happy"')
    await page.keyboard.press('Escape')
    await page.locator('nav a[href="#demo"]').click()
    await page.getByRole('button', { name: 'Thinking', exact: true }).click()
    await expect(page.locator('.demo-host canvas')).toHaveAccessibleName('Mimo, thinking')
    await page.locator('header .wordmark').click()
    await expect(page.locator('.family canvas')).toHaveCount(7)
    expect(errors).toEqual([])
    console.log(type.name(), browser.version(), 'passed offline')
  } catch (e) {
    console.error(type.name(), String(e).slice(0, 500))
    process.exitCode = 1
  } finally {
    await browser.close()
  }
}
