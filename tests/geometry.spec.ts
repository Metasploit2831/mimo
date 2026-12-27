import { test, expect } from '@playwright/test'
import { HEADS, PALETTES, geometry, preset, morphGeometry } from '../src/engine/geometry'
import { EXPRESSIONS, pose } from '../src/engine/motion'

test('eyes remain inside every head with room for gaze and expression changes', async ({ page }) => {
  const cases = []
  for (const head of HEADS)
    for (const headSize of [0.65, 0.89, 1, 1.28, 1.35])
      for (const bodyWidth of [0.65, 1.35])
        for (const bodyHeight of [0.65, 1.35])
          for (const headY of [-25, 25])
            for (const eyeSize of [0.5, 1.6]) {
              const settings = {
                head,
                headSize,
                bodyWidth,
                bodyHeight,
                headY,
                eyeSize,
                eyeSpacing: 1.35,
                headX: 35,
              }
              const { head: h, body: b, face } = geometry(settings)
              cases.push({ settings, d: h.d, face, connected: h.bottom > b.top })
            }
  const invalid = await page.evaluate((rows) => {
    const ctx = document.createElement('canvas').getContext('2d')!
    return rows
      .filter(({ face: f, d, connected }) => {
        const path = new Path2D(d)
        if (!f.size || !connected) return true
        for (const side of [-1, 1])
          for (const dx of [-1, 1])
            for (const dy of [-1, 1]) {
              const x = f.x + side * f.spacing + dx * (11 * f.size + 3),
                y = f.y + dy * (17 * f.size + 3)
              if (!ctx.isPointInPath(path, x, y)) return true
            }
        return false
      })
      .map((row) => row.settings)
  }, cases)
  expect(invalid).toEqual([])
})

test('preset morphs have exact endpoints and continuous contours', () => {
  const signatures = PALETTES.map((name) => geometry(preset(name)))
  expect(new Set(signatures.map((m) => m.head.d)).size).toBe(7)
  for (const a of signatures)
    for (const b of signatures) {
      expect(morphGeometry(a, b, 0)).toBe(a)
      expect(morphGeometry(a, b, 1)).toBe(b)
      const shape = morphGeometry(a, b, 0.5)
      for (const part of [shape.head, shape.body]) {
        expect(part.d).toMatch(/^M.+C.+Z$/)
        expect(part.samples.flat().every(Number.isFinite)).toBe(true)
      }
      expect(shape.head.bottom).toBeGreaterThan(shape.body.top)
    }
})

test('full-size expressions keep crowns in frame during the highest jumps', () => {
  // Apply the exact motion transform to the outer edge at the gallery zoom.
  const poses = EXPRESSIONS.flatMap((mood) =>
    Array.from({ length: 48 }, (_, frame) => pose(mood, frame / 15, 2)),
  )
  let minY = Infinity
  for (const head of HEADS)
    for (const headSize of [0.65, 1.35])
      for (const bodyHeight of [0.65, 1.35])
        for (const headY of [-25, 25]) {
          const g = geometry({ head, headSize, bodyHeight, headY })
          for (const { angle, scale, lift } of poses) {
            const c = Math.cos(angle) * scale,
              s = Math.sin(angle) * scale
            for (const [x, y] of g.head.samples) {
              const ty = g.neck.y - lift + c * (y - g.neck.y) + s * (x - g.neck.x)
              minY = Math.min(minY, 220 + 1.04 * (ty - 220))
            }
          }
        }
  expect(minY).toBeGreaterThan(0)
})

test('a drag is one undo step and the edited contour is keyboard accessible', async ({ page }) => {
  await page.goto('/#studio')
  const head = page.getByRole('button', { name: 'Edit head', exact: true })
  const body = page.getByRole('button', { name: 'Edit body', exact: true })
  const points = page.locator('[data-point]')
  await head.click()
  await expect(points).toHaveCount(12)
  const original = await head.getAttribute('d')
  const box = (await points.first().boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 20, y + 15, { steps: 9 })
  await page.mouse.up()
  await expect(head).not.toHaveAttribute('d', original!)
  const changed = await head.getAttribute('d')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(head).toHaveAttribute('d', original!)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(head).toHaveAttribute('d', changed!)
  await points.first().press('Shift+ArrowDown')
  await expect(head).not.toHaveAttribute('d', changed!)
  await points.first().press('Insert')
  await expect(points).toHaveCount(13)
  await page.keyboard.press('Delete')
  await expect(points).toHaveCount(12)
  await page.keyboard.press('Escape')
  await expect(points).toHaveCount(0)
  await body.press('Enter')
  await expect(points.first()).toBeFocused()
  const initialBody = await body.getAttribute('d')
  await points.first().press('ArrowRight')
  await expect(body).not.toHaveAttribute('d', initialBody!)
  await page.getByRole('button', { name: 'Reset body', exact: true }).click()
  await expect(body).toHaveAttribute('d', initialBody!)
  await expect(head).not.toHaveAttribute('d', original!)
})

test.describe('touch editing', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('touch capture follows a long drag beyond the browser pan threshold', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'This gesture uses native Chromium touch input.')
    await page.goto('/#studio')
    const head = page.getByRole('button', { name: 'Edit head', exact: true })
    await head.tap()
    const handle = page.locator('[data-point="3"]')
    await expect(handle).toBeVisible()
    const start = (await handle.boundingBox())!
    const x = start.x + start.width / 2,
      y = start.y + start.height / 2
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 8; i++) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + 5 * i, y }],
      })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
    await expect
      .poll(async () => {
        const end = (await handle.boundingBox())!
        return Math.round(end.x + end.width / 2 - x)
      })
      .toBe(40)
  })
  test('double-tap inserts an anchor and double-tapping it removes it', async ({ page }) => {
    await page.goto('/#studio')
    const body = page.getByRole('button', { name: 'Edit body', exact: true })
    await body.tap()
    const points = page.locator('[data-point]')
    await expect(points).toHaveCount(14)
    // Pick the midpoint of an upper-body outline segment.
    const { x, y } = await body.evaluate((el) => {
      const path = el as unknown as SVGPathElement
      const p = path.getPointAtLength(path.getTotalLength() * 0.227)
      const screen = p.matrixTransform(path.getScreenCTM()!)
      return { x: screen.x, y: screen.y }
    })
    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
    await expect(points).toHaveCount(15)
    const newPoint = page.locator('[data-point][aria-pressed="true"]')
    await newPoint.tap()
    await newPoint.tap()
    await expect(points).toHaveCount(14)
  })
})
