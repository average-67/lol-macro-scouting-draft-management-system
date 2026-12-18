import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CHROME, openPage, playwrightOf, readPages, runProbes } from './lib.mjs'

const [base, theme, frontend, pagesFile = fileURLToPath(new URL('./before/pages.json', import.meta.url))] = process.argv.slice(2)
if (!base || !theme || !frontend) {
  console.error('usage: node shadows.mjs <baseUrl> <theme> <frontendDir> [pagesFile]')
  process.exit(1)
}
const { probes } = JSON.parse(readFileSync(new URL('./states.json', import.meta.url), 'utf8'))
const g4 = probes.filter((p) => p.g4)
const result = await runProbes({ base, theme, frontend, pagesFile, probes: g4 })
const shown = ['boxShadow', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor']
for (const [name, states] of Object.entries(result.probes))
  for (const [state, r] of Object.entries(states)) {
    if (!r.found) {
      console.log(`${name} ${state}: not found`)
      continue
    }
    console.log(`${name} ${state}: ${shown.map((k) => `${k}=${r.values[k]}`).join('; ')}; ringed=${r.facts.ringed}; full=${r.facts.full}`)
  }
const { chromium } = playwrightOf(frontend)
const browser = await chromium.launch({ executablePath: CHROME })
const { ctx, page } = await openPage(browser, base + readPages(pagesFile).start, theme)
const z = await page.evaluate(() => ({
  grain: getComputedStyle(document.body, '::before').zIndex,
  canvas: [...document.querySelectorAll('canvas')].map((c) => getComputedStyle(c).zIndex),
}))
console.log(`body::before z-index=${z.grain}; canvas z-index=${z.canvas.join(',') || 'none'}`)
await ctx.close()
await browser.close()
