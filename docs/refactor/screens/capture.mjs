import { createRequire } from 'node:module'
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'

const [base, out, pagesFile, frontend = 'C:/Users/FSOS/Desktop/Hackathon/wt-lol-before/frontend'] = process.argv.slice(2)
if (!base || !out || !pagesFile) {
  console.error('usage: node capture.mjs <baseUrl> <outDir> <pages.json> [frontendDir]')
  process.exit(1)
}
const { chromium } = createRequire(join(frontend, 'package.json'))('playwright')
const pages = JSON.parse(readFileSync(pagesFile, 'utf8'))
mkdirSync(out, { recursive: true })
copyFileSync(pagesFile, join(out, 'pages.json'))
const sizes = { phone: { width: 375, height: 812 }, desktop: { width: 1440, height: 900 } }
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
let ok = 0
for (const p of pages) {
  const errors = []
  const files = []
  for (const theme of ['dark', 'light']) {
    for (const [vp, viewport] of Object.entries(sizes)) {
      const file = `${p.name}-${theme}-${vp}.png`
      const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', colorScheme: theme })
      try {
        await ctx.addInitScript((t) => {
          localStorage.setItem('theme', t)
          sessionStorage.setItem('intro-seen', '1')
          localStorage.setItem('team', 'cloud9-kia')
        }, theme)
        const page = await ctx.newPage()
        page.on('console', (m) => m.type() === 'error' && errors.push(`${file}: ${m.text().slice(0, 160)}`))
        page.on('pageerror', (e) => errors.push(`${file}: pageerror ${e.message.slice(0, 160)}`))
        await page.goto(base + p.path, { waitUntil: 'load' })
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
        await page
          .waitForFunction(() => !document.querySelector('[class*="skeleton"],[aria-busy="true"],[role="progressbar"]'), null, { timeout: 15000 })
          .catch(() => {})
        await page.addStyleTag({ content: '*, *::before, *::after { content-visibility: visible !important; }' })
        await page.waitForTimeout(500)
        await page.screenshot({ path: join(out, file), fullPage: true })
        files.push(file)
        ok++
      } catch (e) {
        errors.push(`${file}: FAILED ${e.message.split('\n')[0]}`)
      }
      await ctx.close()
    }
  }
  console.log(`${p.name}: ${files.length}/4 png, ${errors.length} errors`)
  errors.slice(0, 5).forEach((e) => console.log('  ' + e))
}
await browser.close()
console.log(`done: ${ok} png in ${out}`)
