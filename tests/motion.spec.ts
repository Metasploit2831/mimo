import { expect, test } from '@playwright/test'

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test('navigation and Bring to life with motion preference ' + reducedMotion, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await page.goto('/')
    await page.getByRole('link', { name: 'Open Studio', exact: true }).first().click()
    await page.getByRole('button', { name: 'Bring to life' }).click()
    const preview = page.getByRole('dialog', { name: 'Mimo preview' })
    await expect(preview).toBeVisible()
    await expect(preview).toHaveCSS('animation-name', reducedMotion === 'reduce' ? 'none' : 'mimo-unfold')
    await page.keyboard.press('Escape')
    await expect(preview).toBeHidden()
    await page.evaluate(async () => {
      location.hash = 'demo'
      await new Promise(resolve => setTimeout(resolve, 35))
      location.hash = 'docs'
    })
    await expect(page.locator('.app')).toHaveAttribute('data-page', 'docs')
    await page.goBack()
    await expect(page.locator('.app')).toHaveAttribute('data-page', 'demo')
  })
}
