import { AxeBuilder } from '@axe-core/playwright'
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

mkdirSync('artifacts', { recursive: true })
const browser = await chromium.launch()
const summary = {}
const base = 'http://127.0.0.1:5173/'
const reports = new Set()
const requested = new Set(process.argv.slice(2))

async function inspect(page, name) {
  await page.evaluate(() => document.fonts.ready)
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  const data = (summary[name] = {
    passed: report.passes.length,
    violations: report.violations.map(({ id, help, impact, nodes }) => ({
      id,
      help,
      impact,
      nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary })),
    })),
    incomplete: report.incomplete.map(({ id, nodes }) => ({
      id,
      count: nodes.length,
      examples: nodes.slice(0, 4).map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
  })
  console.log(
    name,
    data.passed + ' checks passed',
    data.violations.map((v) => v.id + ' x' + v.nodes.length).join(', ') || 'no failures',
  )
  if (data.violations.length) process.exitCode = 1
  for (const { id, impact, nodes } of data.violations) {
    for (const { target, failureSummary } of nodes) {
      const key = id + ' ' + failureSummary.replace(/[0-9]+\.\d+px/g, 'px')
      if (reports.has(key)) continue
      reports.add(key)
      console.log(impact, id, target.join(' '), failureSummary)
    }
  }
  writeFileSync('artifacts/axe-report.json', JSON.stringify(summary, null, 2))
}
async function scan(size, theme) {
  const mobile = size === 'mobile'
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    hasTouch: mobile,
    reducedMotion: 'reduce',
  })
  try {
    await context.addInitScript((t) => {
      if (window.location.hostname === '127.0.0.1') window.localStorage.setItem('mimo.theme.v2', t)
    }, theme)
    const page = await context.newPage()
    page.setDefaultTimeout(7500)
    for (const route of ['studio', 'demo', 'home', 'docs']) {
      const name = route + '-' + size + '-' + theme
      await page.goto(base + '#' + route, { waitUntil: 'domcontentloaded' })
      await page.locator('main h1').waitFor({ state: 'attached' })
      if (!requested.size || requested.has(route)) await inspect(page, name)
      if (route === 'studio') {
        if (!requested.size || requested.has('export')) {
          await page.locator('header .header-export').click()
          await page.locator('dialog[open] .mx-code').waitFor()
          await inspect(page, 'export-' + size + '-' + theme)
          await page.keyboard.press('Escape')
        }
        if (!requested.size || requested.has('editor')) {
          await page.getByRole('button', { name: 'Edit head', exact: true }).click()
          for (const summary of await page.locator('.settings summary').all()) await summary.click()
          await page.locator('[data-point]').first().focus()
          await inspect(page, 'editor-' + size + '-' + theme)
        }
      }
    }
  } finally {
    await context.close()
  }
}
try {
  for (const size of ['desktop', 'mobile']) for (const theme of ['light', 'dark']) await scan(size, theme)
} finally {
  await browser.close()
}
