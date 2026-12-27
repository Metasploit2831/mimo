import { expect, test, type Page } from '@playwright/test'
import { DEFAULTS, PALETTES, preset } from '../src/engine/geometry'
import { EXPRESSIONS } from '../src/engine/render'
import { label } from '../src/state'

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('mimo.character.v1')!))
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first()
const select = (page: Page, name: string) => btn(page, name).click()

test('defaults, companions, customization, history and saved preferences', async ({ page }) => {
  await page.goto('/#studio')
  await expect.poll(() => saved(page)).toMatchObject(DEFAULTS)
  await select(page, 'Capsule')
  await select(page, 'Wide')
  await select(page, 'Sunset')
  await select(page, 'Dog')
  await expect(page.getByLabel('Cat color')).toHaveCount(0)
  await page.getByLabel('Dog color').selectOption('match')
  await select(page, 'Both')
  await page.getByLabel('Cat color').selectOption('ember')
  await select(page, 'Light mode')
  await select(page, 'Sound on')
  const top = await page.locator('.stage').boundingBox()
  for (const [heading, setting] of [
    ['Material', 'Frost'],
    ['Proportions', 'Head size'],
    ['Motion', 'Animation speed'],
  ]) {
    await page.locator('summary').filter({ hasText: heading }).click()
    await page.getByRole('slider', { name: setting }).press('ArrowRight')
  }
  expect(await page.locator('.stage').boundingBox()).toEqual(top)
  const custom = {
    head: 'capsule',
    body: 'wide',
    palette: 'sunset',
    dog: true,
    cat: true,
    dogColor: 'match',
    catColor: 'ember',
    frost: 0.16,
    headSize: 1.01,
    speed: 1.01,
  }
  await expect.poll(() => saved(page)).toMatchObject(custom)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(btn(page, 'Sound off')).toBeVisible()
  await expect.poll(() => saved(page)).toMatchObject(custom)
  await select(page, 'Reset shapes')
  await expect.poll(() => saved(page)).toMatchObject({ ...custom, head: 'round', body: 'soft', headSize: 1 })
  await select(page, 'Reset character')
  await expect.poll(() => saved(page)).toEqual(DEFAULTS)
  await select(page, 'Undo')
  await expect.poll(() => saved(page)).toMatchObject({ palette: 'sunset' })
  await select(page, 'Redo')
  await expect.poll(() => saved(page)).toEqual(DEFAULTS)
})

test('signature characters and surprise choices load editable individual geometries', async ({ page }) => {
  for (const name of PALETTES) {
    await page.goto('/#home')
    await select(page, 'Edit ' + label(name) + ' in Studio')
    await expect(page.locator('.workspace')).toBeVisible()
    await expect.poll(() => saved(page)).toMatchObject({ ...preset(name), dog: true, cat: true })
  }
  for (let i = 0; i < 8; i++) {
    const { palette } = await saved(page)
    await select(page, 'Surprise me')
    await expect.poll(async () => (await saved(page)).palette).not.toBe(palette)
  }
  await select(page, 'Bring to life')
  const theatre = page.getByRole('dialog')
  await expect(theatre).toBeVisible()
  await theatre.getByLabel('Current expression').selectOption('thinking')
  await theatre.getByLabel('Pause animation').click()
  await theatre.getByLabel('Resume animation').click()
  await page.keyboard.press('Escape')
  await expect(theatre).not.toBeVisible()
  await expect(page.getByLabel('Current expression')).toHaveValue('thinking')
})

test('a gallery hover stays silent and a click applies the expression', async ({ page }) => {
  await page.addInitScript(() => {
    const audio = AudioContext.prototype.createOscillator
    ;(window as any).sounds = 0
    AudioContext.prototype.createOscillator = function () {
      ;(window as any).sounds++
      return audio.call(this)
    }
  })
  await page.goto('/#expressions')
  await expect(page.locator('.expression-card')).toHaveCount(EXPRESSIONS.length)
  const grid = await page
    .locator('.tiles')
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  expect(grid).toBe(4)
  const hover = btn(page, 'Apply love')
  await hover.hover()
  expect(await page.evaluate(() => (window as any).sounds)).toBe(0)
  await hover.click()
  await expect.poll(async () => page.evaluate(() => (window as any).sounds)).toBeGreaterThan(0)
  await expect(page.getByLabel('Current expression')).toHaveValue('love')
  await select(page, 'Assistant')
  await expect(page.locator('.expression-card')).toHaveCount(9)
  await select(page, 'Apply speaking')
  await expect.poll(() => saved(page)).toMatchObject({ expression: 'speaking' })
})

test('the assistant updates the real SDK and returns to idle after streaming', async ({ page }) => {
  await page.goto('/#demo')
  await select(page, 'Error')
  const canvas = page.locator('.demo-host canvas')
  await expect(canvas).toHaveAttribute('aria-label', 'Mimo, error')
  await page.getByLabel('Message Mimo').fill('Which colors do you like?')
  await select(page, 'Send message')
  for (const m of ['listening', 'curious', 'thinking', 'speaking', 'success', 'idle']) {
    await expect(canvas).toHaveAttribute('aria-label', 'Mimo, ' + m)
  }
  await expect(page.getByRole('log')).toContainText('Aurora')
  await expect(page.locator('.example')).toContainText('mimo.setState("waiting")')
})

test('reduced motion, responsive layouts and navigation', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#studio')
  const pixels = () => page.locator('.stage canvas').evaluate((node: HTMLCanvasElement) => node.toDataURL())
  await page.waitForFunction(() => document.querySelector('canvas')!.width > 300)
  await page.waitForTimeout(120)
  const still = await pixels()
  await page.waitForTimeout(260)
  expect((await pixels()) === still).toBe(true)
  await select(page, 'Ember')
  expect((await pixels()) === still).toBe(false)
  for (const w of [320, 390, 768, 1024, 1560]) {
    await page.setViewportSize({ width: w, height: 850 })
    for (const route of ['studio', 'docs', 'demo', 'home']) {
      await page.goto('/#' + route)
      await page
        .locator('main.' + { studio: 'studio', docs: 'docs', demo: 'developer-page', home: 'landing' }[route])
        .waitFor()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route + ' width').toBe(w)
    }
  }
  expect(errors).toEqual([])
})

test('preset chooser, expression HTML and saved material match', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#studio')
  await select(page, 'Choose a signature character')
  await page.locator('.preset-grid').getByRole('button', { name: 'Ember' }).click()
  await expect.poll(() => saved(page)).toMatchObject({ head: 'spiked', body: 'wide', expression: 'angry' })
  const head = page.locator('[data-shape="head"]')
  await expect(head).toHaveAttribute('transform', /rotate/)
  const rect = (await head.boundingBox())!
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2)
  await expect(page.locator('[data-point]').first()).toBeVisible()
  await select(page, 'Done')
  await select(page, 'Copy code for love')
  const html = await page.evaluate(() => navigator.clipboard.readText())
  expect(html).toContain('"expression": "love"')
  expect(html).toContain('"head": "spiked"')
  expect(html).toContain('"dogColor": "ocean"')
})
