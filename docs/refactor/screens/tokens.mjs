import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [base, out, theme = 'dark', frontend = 'C:/Users/FSOS/Desktop/Hackathon/wt-lol-before/frontend', pathsArg] = process.argv.slice(2)
if (!base || !out) {
  console.error('usage: node tokens.mjs <baseUrl> <outFile> <theme> <frontendDir> [pathsJson]')
  process.exit(1)
}
const paths = pathsArg ? JSON.parse(pathsArg) : ['/?team=cloud9-kia', '/draft?team=cloud9-kia&opponent=lyon']
const { chromium } = createRequire(join(frontend, 'package.json'))('playwright')

const targets = {
  body: ['body'],
  card: ['.bg-card'],
  button: ['button'],
  navLink: ['aside a', 'nav a', 'header a'],
  pressedTrue: ['[aria-pressed="true"]', '[aria-selected="true"]', '[aria-current="page"]'],
  pressedFalse: ['[aria-pressed="false"]', '[role="tab"][aria-selected="false"]'],
  disabled: ['button:disabled', '[aria-disabled="true"]', 'input:disabled'],
  themeToggle: ['button[aria-label*="theme" i]', 'button[title*="theme" i]', 'button[aria-label*="dark" i]', 'button[aria-label*="light" i]'],
  teamTag: ['span.inline-grid.rounded-sm.border', '[data-slot="team-tag"]', '[class*="team-tag"]', '[class*="TeamTag"]', '[class*="tag"]'],
  tableHeader: ['th', '[role="columnheader"]'],
  chartMark: ['.recharts-bar-rectangle path', '.recharts-rectangle', 'svg rect', 'svg path[fill]'],
}

const props = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'boxShadow', 'outlineColor', 'outlineStyle', 'outlineWidth', 'fill', 'stroke', 'fontFamily', 'fontSize', 'borderRadius']

const sample = (page, key, selectors, mode) =>
  page.evaluate(
    ({ key, selectors, mode, props }) => {
      let el = null
      let used = null
      if (mode === 'focus') {
        el = document.activeElement && document.activeElement !== document.body ? document.activeElement : null
        used = el ? 'document.activeElement' : null
      } else {
        for (const s of selectors) {
          el = document.querySelector(s)
          if (el) {
            used = s
            break
          }
        }
      }
      if (!el) return { selector: null }
      const cs = getComputedStyle(el)
      const values = {}
      for (const p of props) values[p] = cs[p]
      return { selector: used, tag: el.tagName.toLowerCase(), values }
    },
    { key, selectors, mode, props },
  )

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const result = { theme, base, pages: {} }
for (const p of paths) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', colorScheme: theme })
  await ctx.addInitScript((t) => {
    localStorage.setItem('theme', t)
    sessionStorage.setItem('intro-seen', '1')
    sessionStorage.setItem('team-dialog-seen', '1')
  }, theme)
  const page = await ctx.newPage()
  await page.goto(base + p, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await page
    .waitForFunction(() => !document.querySelector('[class*="skeleton"],[aria-busy="true"],[role="progressbar"]'), null, { timeout: 15000 })
    .catch(() => {})
  await page.waitForTimeout(500)
  await page.mouse.move(0, 0)

  const rootVars = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement)
    const names = new Set()
    for (const sheet of document.styleSheets) {
      let rules
      try {
        rules = sheet.cssRules
      } catch {
        continue
      }
      const walk = (list) => {
        for (const r of list) {
          if (r.style) for (const n of r.style) if (n.startsWith('--')) names.add(n)
          if (r.cssRules) walk(r.cssRules)
        }
      }
      walk(rules)
    }
    for (const n of document.documentElement.style) if (n.startsWith('--')) names.add(n)
    return Object.fromEntries([...names].sort().map((n) => [n, cs.getPropertyValue(n).trim()]))
  })

  const elements = {}
  for (const [key, selectors] of Object.entries(targets)) elements[key] = await sample(page, key, selectors, 'query')

  await page.evaluate(() => document.activeElement && document.activeElement.blur())
  await page.keyboard.press('Tab')
  elements.focused = await sample(page, 'focused', [], 'focus')
  await page.evaluate(() => document.activeElement && document.activeElement.blur())

  const btn = page.locator('button:visible').first()
  if (await btn.count()) {
    await btn.hover().catch(() => {})
    await page.waitForTimeout(300)
    const h = await btn.evaluate((el, props) => {
      const cs = getComputedStyle(el)
      return Object.fromEntries(props.map((q) => [q, cs[q]]))
    }, props)
    elements.hovered = { selector: 'button:visible (first, page.hover)', tag: 'button', values: h }
  } else elements.hovered = { selector: null }

  result.pages[p] = { customProperties: rootVars, customPropertyCount: Object.keys(rootVars).length, elements }
  await ctx.close()
}
await browser.close()
writeFileSync(out, JSON.stringify(result, null, 2))
for (const [p, d] of Object.entries(result.pages)) {
  const missing = Object.entries(d.elements).filter(([, v]) => !v.selector).map(([k]) => k)
  console.log(`${p}: ${d.customPropertyCount} vars; missing: ${missing.join(',') || 'none'}`)
}
