import { test, expect } from '@playwright/test'
import { buildSync } from 'esbuild'

declare global {
  interface Window {
    MimoRenderTest: typeof import('../src/engine/render') & typeof import('../src/engine/geometry')
  }
}

// Exercise the portable engine on a blank page without mounting Studio.
const bundle = buildSync({
  stdin: {
    contents: 'export * from "./src/engine/render.js"; export * from "./src/engine/geometry.js"',
    resolveDir: process.cwd(),
  },
  format: 'iife',
  globalName: 'MimoRenderTest',
  bundle: true,
  write: false,
}).outputFiles[0].text

test.beforeEach(async ({ page }) => {
  await page.addScriptTag({ content: bundle })
})

test('all expressions fit the gallery, including wide bodies and moving tails', async ({ page }) => {
  const clips = await page.evaluate(() => {
    const { DEFAULTS, PALETTES, HEADS, EXPRESSIONS, preset, createRenderer } = window.MimoRenderTest
    const canvas = document.createElement('canvas')
    const w = (canvas.width = 300)
    const h = (canvas.height = 220)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const renderer = createRenderer(canvas)
    const characters = [
      ...PALETTES.map((name) => ({ ...preset(name), dog: true, cat: true })),
      ...HEADS.map((head) => ({
        ...DEFAULTS,
        head,
        headSize: 1.35,
        headX: -35,
        headY: -25,
        body: 'wide',
        bodyHeight: 1.35,
        bodyWidth: 1.35,
      })),
    ]
    const failures = []
    for (const character of characters) {
      for (const expression of EXPRESSIONS) {
        for (const time of [0, 0.35, 1.54, 4.52]) {
          renderer.draw({ ...character, expression }, time, { transition: false, zoom: 1.04 })
          const pixels = ctx.getImageData(0, 0, w, h).data
          const alpha = (x: number, y: number) => pixels[4 * (y * w + x) + 3]
          let edge = 0
          for (let x = 0; x < w; x++) edge = Math.max(edge, alpha(x, 0), alpha(x, h - 1))
          for (let y = 0; y < h; y++) edge = Math.max(edge, alpha(0, y), alpha(w - 1, y))
          if (edge > 12) failures.push({ head: character.head, expression, time, edge })
        }
      }
    }
    renderer.destroy()
    return failures
  })
  expect(clips).toEqual([])
})

test('material and motion settings change the rendered image, reduced motion stays still', async ({
  page,
}) => {
  const result = await page.evaluate(() => {
    const { DEFAULTS, createRenderer } = window.MimoRenderTest
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 440
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    function frame(settings: Record<string, number>, time: number) {
      const renderer = createRenderer(canvas)
      renderer.draw({ ...DEFAULTS, ...settings }, time, { transition: false })
      renderer.destroy()
      return ctx.getImageData(0, 0, 600, 440).data
    }
    const base = frame({}, 1.4)
    const deltas = Object.entries({
      frost: 0,
      glow: 0,
      flow: 0.9,
      gradientSpeed: 0,
      speed: 2,
      breathing: 0,
    }).map(([name, value]) => {
      const updated = frame({ [name]: value }, 1.4)
      let diff = 0
      for (let i = 0; i < updated.length; i++) if (Math.abs(updated[i] - base[i]) > 1) diff++
      return { name, diff }
    })
    const renderer = createRenderer(canvas)
    renderer.draw(DEFAULTS, 0, { reducedMotion: true })
    const a = canvas.toDataURL()
    renderer.draw(DEFAULTS, 2.25, { reducedMotion: true, lookX: 1, lookY: -1 })
    const still = a === canvas.toDataURL()
    renderer.destroy()
    const alpha = (x: number, y: number) => base[4 * (600 * y + x) + 3]
    return { deltas, still, samples: [alpha(300, 270), alpha(300, 355), alpha(300, 395)] }
  })
  expect(result.still).toBe(true)
  for (const { name, diff } of result.deltas) expect(diff, name).toBeGreaterThan(100)
  expect(result.samples[0]).toBe(255)
  expect(result.samples[1]).toBeGreaterThan(0)
  expect(result.samples[1]).toBeLessThan(255)
  expect(result.samples[2]).toBe(0)
})

test('independent pet palettes leave Mimo and the other pet unchanged', async ({ page }) => {
  const result = await page.evaluate(() => {
    const { DEFAULTS, createRenderer } = window.MimoRenderTest
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 440
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const renderer = createRenderer(canvas)
    function frame(settings: Record<string, boolean | string>) {
      renderer.draw({ ...DEFAULTS, ...settings }, 0, { transition: false })
      return ctx.getImageData(0, 0, 600, 440).data
    }
    const same = (a: Uint8ClampedArray, b: Uint8ClampedArray, left: number, right: number) => {
      for (let y = 0; y < 440; y++)
        for (let x = left; x < right; x++) {
          const k = 4 * (y * 600 + x)
          for (let i = k; i < k + 4; i++) if (a[i] !== b[i]) return false
        }
      return true
    }
    const start = frame({})
    const solo = frame({ dog: false, cat: false })
    const dog = frame({ dogColor: 'match' })
    const cat = frame({ catColor: 'candy' })
    renderer.destroy()
    return {
      avatar: same(start, solo, 212, 390),
      dogOnly: !same(start, dog, 0, 210) && same(start, dog, 210, 600),
      catOnly: !same(start, cat, 390, 600) && same(start, cat, 0, 390),
    }
  })
  expect(result).toEqual({ avatar: true, dogOnly: true, catOnly: true })
})
