import { expect, test, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import type { CodeFormat } from '../src/export'

// Render each exported file in a clean document. The generator alone loads
// Studio modules. The receiving page has no imports from the workspace.
async function fixture(page: Page) {
  await page.route('**/sdk-fixture', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>body{width:600px;margin:0}</style><main></main>',
    }),
  )
  await page.goto('/sdk-fixture')
}

test('portable HTML, JavaScript, JSON, custom element, React and Framer-compatible TSX', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await fixture(page)
  await page.addScriptTag({
    type: 'module',
    content: `
    import { buildSource, codeFormats } from '/src/export.ts'
    import { DEFAULTS } from '/src/engine/geometry.js'
    import { createRenderer } from '/src/engine/render.js'
    const custom = { ...DEFAULTS, expression:'love', palette:'aurora', dogColor:'match',
      catColor:'ember', frost:0.24, glow:0.45, flow:0.73, eyeSize:1.2,
      headPoints:[[0,-138],[65,-65],[45,0],[0,12],[-52,-6],[-59,-80]] }
    const reference = document.createElement('canvas')
    reference.width = 600 * Math.min(devicePixelRatio, 3)
    reference.height = 440 * Math.min(devicePixelRatio, 3)
    const renderer = createRenderer(reference)
    renderer.draw(custom, 0, {reducedMotion:true, transition:false})
    window.studioPixels = reference.toDataURL()
    renderer.destroy()
    window.files = Object.fromEntries(Object.keys(codeFormats).map(format=>[format,buildSource(format,custom)]))
  `,
  })
  await page.waitForFunction(() => 'files' in window)
  const studioPixels = await page.evaluate(() => (window as any).studioPixels)
  const files = (await page.evaluate(() => (window as any).files)) as Record<CodeFormat, string>
  const config = JSON.parse(files.json)
  expect(config.headPoints).toHaveLength(6)
  expect(config.sound).toBe(false)
  expect(config.background).toBe('transparent')

  await fixture(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setContent(files.html)
  await expect(page.locator('canvas')).toHaveAccessibleName('Mimo, love')
  expect(await page.evaluate(() => (window as any).mimo.getConfig())).toMatchObject(config)
  const exportedPixels = await page.evaluate(() =>
    (window as any).mimo.setSize(600, 440).getCanvas().toDataURL(),
  )
  expect(exportedPixels === studioPixels, 'Studio and HTML should draw the same customized character').toBe(
    true,
  )
  await page.evaluate(() => (window as any).mimo.destroy())
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  await fixture(page)
  await page.addScriptTag({
    type: 'module',
    content:
      files.js +
      `
    window.assistant=createMimo().mount(document.querySelector('main'))
  `,
  })
  await expect(page.locator('canvas')).toHaveAccessibleName('Mimo, love')
  await page.evaluate(() => {
    const mimo = (window as any).assistant
    mimo
      .setState('generating')
      .setPalette('plum')
      .setSize(300)
      .setSpeed(1.5)
      .setCompanions(['cat'])
      .setCompanionColor('cat', 'mint')
  })
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAccessibleName('Mimo, speaking')
  await expect(canvas).toHaveCSS('width', '300px')
  expect(await page.evaluate(() => (window as any).assistant.getConfig())).toMatchObject({
    ...config,
    expression: 'speaking',
    palette: 'plum',
    speed: 1.5,
    dog: false,
    catColor: 'mint',
  })
  await page.evaluate(() => {
    ;(window as any).assistant.pause()
  })
  const pixels = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())
  const frozen = await pixels()
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  expect(await pixels()).toBe(frozen)
  await page.evaluate(() => {
    ;(window as any).assistant.resume()
  })
  await expect.poll(async () => (await pixels()) !== frozen).toBe(true)
  await page.evaluate(() => {
    ;(window as any).assistant.destroy()
  })
  await expect(canvas).toHaveCount(0)

  await fixture(page)
  await page.addScriptTag({ content: files.component })
  await page.evaluate(() => {
    document.body.innerHTML = '<mimo-character expression="curious"></mimo-character>'
  })
  await expect(canvas).toHaveAccessibleName('Mimo, curious')
  await page.locator('mimo-character').evaluate((el) => el.setAttribute('expression', 'thinking'))
  await expect(canvas).toHaveAccessibleName('Mimo, thinking')
  expect(
    await page.locator('mimo-character').evaluate((el: any) => {
      el.remove()
      return el.mimo.getCanvas()
    }),
  ).toBeNull()

  for (const source of [files.react, files.framer]) {
    await fixture(page)
    const compiled = await build({
      stdin: {
        loader: 'tsx',
        resolveDir: process.cwd(),
        contents:
          source +
          `
        import { createRoot } from "react-dom/client"
        const root = createRoot(document.querySelector("main")!)
        window.show = (expression) => root.render(<MimoCharacter expression={expression} />)
        window.closeMimo = () => root.unmount()
        window.show("listening")
      `,
      },
      bundle: true,
      write: false,
      define: { 'process.env.NODE_ENV': '"production"' },
    })
    await page.addScriptTag({ content: compiled.outputFiles[0].text })
    await expect(canvas).toHaveAccessibleName('Mimo, listening')
    const original = await canvas.elementHandle()
    await page.evaluate(() => (window as any).show('happy'))
    await expect(canvas).toHaveAccessibleName('Mimo, happy')
    expect(await original?.evaluate((el) => el.isConnected)).toBe(true)
    await page.evaluate(() => (window as any).closeMimo())
    await expect(canvas).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('PNG and motion exports decode with the expected dimensions, duration and alpha', async ({ page }) => {
  await fixture(page)
  await page.addScriptTag({
    type: 'module',
    content: `
    import { downloadPNG } from '/src/export.ts'
    import { downloadMotion } from '/src/media.ts'
    import { supportsWebm } from '/src/webm.ts'
    import { DEFAULTS } from '/src/engine/geometry.js'
    window.webm = await supportsWebm()
    window.save = format => format === 'png' ? downloadPNG(DEFAULTS) :
      downloadMotion(format,DEFAULTS,format==='gif'?'#fff':'transparent',new AbortController().signal,()=>{})
  `,
  })
  await page.waitForFunction(() => 'save' in window)
  const formats = ['png', 'gif', 'svg']
  if (await page.evaluate(() => (window as any).webm)) formats.push('webm')
  for (const format of formats) {
    const downloadPromise = page.waitForEvent('download')
    await page.evaluate((format) => (window as any).save(format), format)
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('mimo-idle.' + format)
    const bytes = await readFile(await download.path())
    expect(bytes.length).toBeGreaterThan(10000)
    const type = format === 'webm' ? 'video/webm' : format === 'svg' ? 'image/svg+xml' : 'image/' + format
    await page.route('**/result.' + format, (route) => route.fulfill({ contentType: type, body: bytes }))
    const decoded = await page.evaluate(async (format) => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!
      let element: HTMLImageElement | HTMLVideoElement
      if (format === 'webm') {
        element = document.createElement('video')
        element.muted = true
        element.src = '/result.webm'
        document.body.appendChild(element)
        await element.play()
        await new Promise((resolve) => setTimeout(resolve, 150))
        canvas.width = element.videoWidth
        canvas.height = element.videoHeight
      } else {
        element = new Image()
        element.src = '/result.' + format
        document.body.appendChild(element)
        await element.decode()
        canvas.width = element.naturalWidth
        canvas.height = element.naturalHeight
      }
      ctx.drawImage(element, 0, 0)
      const alpha = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3]
      const summary = {
        width: canvas.width,
        height: canvas.height,
        duration: element instanceof HTMLVideoElement ? element.duration : null,
        edge: alpha(0, 0),
        center: alpha(canvas.width / 2, canvas.height / 2),
      }
      return summary
    }, format)
    expect(decoded.width).toBe(format === 'png' ? 3000 : 600)
    expect(decoded.height).toBe(format === 'png' ? 2200 : 440)
    expect(decoded.center).toBeGreaterThan(225)
    expect(decoded.edge).toBe(format === 'gif' ? 255 : 0)
    const preview = page.locator('img,video')
    if (format !== 'png') {
      // drawImage can copy only the poster frame of an animated image.
      const first = await preview.screenshot()
      await expect
        .poll(async () => !(await preview.screenshot()).equals(first), { message: format + ' playback' })
        .toBe(true)
    }
    await preview.evaluate((el) => el.remove())
    if (format === 'webm') expect(decoded.duration).toBeCloseTo(3)
    await download.delete()
  }
})
test('Studio export preview updates the source without changing Studio', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#studio')
  await page.getByRole('button', { name: 'Export character' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Export character' })
  await expect(dialog.getByRole('switch', { name: 'Expression sounds' })).not.toBeChecked()
  await dialog.getByLabel('Starting expression').selectOption('listening')
  await expect(dialog.locator('canvas')).toHaveAccessibleName('Mimo, listening')
  await expect(dialog.locator('pre')).toContainText('"expression": "listening"')
  await expect(dialog.locator('pre .token').first()).toBeVisible()
  await dialog.getByRole('button', { name: 'How to use' }).click()
  await expect(dialog.locator('pre')).toContainText('import MimoCharacter')
  await dialog.getByLabel('Export format').selectOption('html')
  await dialog.getByRole('button', { name: 'Copy code' }).click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain('<!doctype html>')
  expect(copied).toContain('window.mimo = Mimo.createMimo(character)')
  await dialog.getByLabel('Export format').selectOption('json')
  await dialog.getByRole('switch', { name: 'Transparent background' }).click()
  const file = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Download source' }).click()
  const download = await file
  expect(download.suggestedFilename()).toBe('mimo.json')
  const config = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(config).toMatchObject({ expression: 'listening', sound: false, background: '#000000' })
  await download.delete()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(page.getByLabel('Current expression').first()).toHaveValue('idle')
  expect(errors).toEqual([])
})
