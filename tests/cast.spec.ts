import { test, expect } from '@playwright/test'
import { DEFAULTS, preset } from '../src/engine/geometry'

test('dark-first landing, keyboard shuffle, character selection and undo', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const lineup = page.locator('.member-name')
  await expect(lineup).toHaveCount(7)
  const order = await lineup.allTextContents()
  const shuffle = page.getByRole('button', { name: 'Shuffle cast' })
  await shuffle.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => lineup.allTextContents()).not.toEqual(order)
  expect((await lineup.allTextContents()).sort()).toEqual(order.sort())
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mimo.character.v1')!))
  await expect.poll(saved).toEqual(DEFAULTS)
  const candy = page.getByRole('button', { name: 'Edit Candy in Studio' })
  await candy.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.autograph')).toHaveText('Candy')
  await expect.poll(saved).toMatchObject({ ...preset('candy'), dog: true, cat: true })
  await page.getByRole('button', { name: 'Load Ember preset' }).click()
  await expect(page.locator('.autograph')).toHaveText('Ember')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.locator('.autograph')).toHaveText('Candy')
  await page.locator('header a[href="#demo"]').click()
  await expect(page.getByRole('heading', { name: 'Chat with Candy' })).toBeVisible()
  await page.locator('header .wordmark').click()
  await page.getByRole('link', { name: 'Open Studio' }).click()
  await expect.poll(saved).toMatchObject({ ...preset('candy'), dog: true, cat: true })
})
test('the cast and controls fit the viewport on phones and laptops', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('.family-member').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [844, 390],
    [414, 736],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1536, 864],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    const { bottom, names } = await page.evaluate(() => ({
      bottom: document.querySelector('.opening')!.getBoundingClientRect().bottom,
      names: Array.from(document.querySelectorAll('.member-name'), (node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return (
          document.elementFromPoint(x + width / 2, y + height / 2)?.closest('button') ===
          node.closest('button')
        )
      }),
    }))
    expect(bottom, 'page height at ' + width).toBeLessThanOrEqual(height + 1)
    expect(names.filter(Boolean), 'usable names at ' + width).toHaveLength(7)
  }
})
