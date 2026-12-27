import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { DEFAULTS, preset } from '../src/engine/geometry'
import { EXPRESSIONS } from '../src/engine/motion'

test('the wall covers every mood and supports keyboard navigation, waves and pause', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Explore the expression wall' }).click()
  const wall = page.locator('#mood-wall')
  const faces = wall.locator('.wall-face')
  const moods = await faces.evaluateAll((nodes) =>
    nodes.map((face) => face.getAttribute('data-mood')!.toLowerCase()),
  )
  expect(new Set(moods).size).toBe(28)
  expect(new Set(moods)).toEqual(new Set(EXPRESSIONS))
  await expect(wall.locator('.wall-face[tabindex="0"]')).toHaveCount(1)
  await faces.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(faces.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(faces.nth(1)).not.toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(faces.nth(1)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(wall.locator('.wall-response strong')).toHaveText(new RegExp('^' + moods[1] + '$', 'i'))
  await wall.getByRole('button', { name: 'Pause wall' }).click()
  await expect(wall.locator('.wall-response')).toHaveCount(0)
  await wall.getByRole('button', { name: 'Resume wall' }).click()
  await expect(wall.getByRole('button', { name: 'Pause wall' })).toBeVisible()
})

test('live assistant follows the code, resets on switch and exports the selected character', async ({
  page,
}) => {
  await page.goto('/#try-mimo')
  const demo = page.locator('#try-mimo')
  const actor = demo.locator('.assistant-live canvas')
  const message = demo.getByRole('textbox')
  const next = demo.getByRole('button', { name: 'Next assistant' })
  const dialogue = demo.getByRole('status')
  await expect(dialogue).toContainText('Aurora')
  await message.fill('Tell me a joke')
  await message.press('Enter')
  await expect(next).toBeDisabled()
  await expect(actor).toHaveAccessibleName('Mimo, thinking')
  await expect(demo.locator('code')).toContainText('mimo.setState("processing")')
  await expect(dialogue).toContainText('three excellent points')
  await expect(next).toBeEnabled()
  await message.fill('How do you feel?')
  await next.click()
  await expect(dialogue).toContainText('Plum')
  await expect(message).toHaveValue('How do you feel?')
  await expect(actor).toHaveAccessibleName('Mimo, idle')
  await expect(demo.locator('code')).toContainText('mimo.setState("waiting")')

  await message.press('Enter')
  await expect(dialogue).toContainText('counting the stars')
  await expect(actor).toHaveAccessibleName('Mimo, sleepy')
  await expect(demo.locator('code')).toContainText('mimo.setExpression("sleepy")')
  const pending = page.waitForEvent('download')
  await demo.getByRole('button', { name: 'Get mimo.js' }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('mimo.js')
  const source = await readFile(await download.path(), 'utf8')
  const config = await page.evaluate(async (source) => {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    try {
      const { createMimo } = await import(url)
      return createMimo().getConfig()
    } finally {
      URL.revokeObjectURL(url)
    }
  }, source)
  expect(config).toMatchObject({ ...preset('plum'), expression: 'idle' })
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mimo.character.v1')!))).toEqual(DEFAULTS)
})

test('a requested expression drives the SDK and the copyable example', async ({ page }) => {
  await page.goto('/#try-mimo')
  const demo = page.locator('#try-mimo')
  const input = demo.getByRole('textbox')
  await input.fill('Can you wink?')
  await input.press('Enter')
  await expect(demo.locator('canvas')).toHaveAccessibleName('Mimo, wink')
  const sample = demo.locator('code')
  await expect(sample).toContainText('mimo.setExpression("wink")')
  // Keep the integration test isolated from the operating system clipboard.
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText(text: string) {
          document.body.dataset.copied = text
        },
      },
    }),
  )
  await demo.getByRole('button', { name: 'Copy integration code' }).click()
  const copied = await page.evaluate(() => document.body.dataset.copied)
  expect(copied).toEqual(await sample.textContent())
  expect(copied).toContain('import { createMimo } from "./mimo.js"')
  await expect(demo.locator('canvas')).toHaveAccessibleName('Mimo, idle')
})

test.describe('touch with reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' })

  test('the wall and footer respond to taps, credit Visi and return to the opening', async ({ page }) => {
    await page.goto('/#mood-wall')
    await page.locator('.wall-face[data-mood="Love"]').first().tap()
    await expect(page.locator('.wall-response')).toContainText('Love')
    await expect(page.getByRole('button', { name: 'Pause wall' })).toHaveCount(0)
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('link', { name: 'Josh Kim’s Visi' })).toHaveAttribute(
      'href',
      'https://github.com/joshkim456/visi',
    )
    const key = footer.getByRole('button', { name: 'Play with Mint' })
    await key.tap()
    await expect(key).toHaveClass(/awake/)
    await expect(footer.getByText('View on GitHub')).toBeVisible()
    await expect(footer.getByText('Back to top')).toHaveCount(0)
  })
})
