import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

export const PROPS = [
  'color',
  'backgroundColor',
  'backgroundImage',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderStyle',
  'boxShadow',
  'outlineColor',
  'outlineWidth',
  'outlineStyle',
  'outlineOffset',
  'opacity',
  'opacityChain',
]

export const VARS = { '--input': 'color', '--primary': 'color', '--accent-tint': 'color', '--shadow-2': 'shadow' }

export const buildOf = (pagesFile) => (basename(pagesFile).includes('after') ? 'after' : 'before')

export const playwrightOf = (frontend) => createRequire(join(frontend, 'package.json'))('playwright')

export const readPages = (pagesFile) => Object.fromEntries(JSON.parse(readFileSync(pagesFile, 'utf8')).map((p) => [p.name, p.path]))

export async function openPage(browser, url, theme, { viewport = { width: 1440, height: 900 }, hold } = {}) {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', colorScheme: theme })
  await ctx.addInitScript((t) => {
    localStorage.setItem('theme', t)
    sessionStorage.setItem('intro-seen', '1')
    localStorage.setItem('team', 'cloud9-kia')
  }, theme)
  const page = await ctx.newPage()
  if (hold) await page.route(hold, () => {})
  await page.goto(url, { waitUntil: 'load' })
  if (!hold) {
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
    await page
      .waitForFunction(() => !document.querySelector('[class*="skeleton"],[aria-busy="true"],[role="progressbar"]'), null, { timeout: 15000 })
      .catch(() => {})
  }
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important}' })
  await page.waitForTimeout(500)
  await page.mouse.move(0, 0)
  return { ctx, page }
}

export const pick = (spec, build) => (typeof spec === 'string' || spec === undefined ? spec : (spec[build] ?? spec.before))

export function readElement(el, props) {
  const cs = getComputedStyle(el)
  const values = {}
  for (const p of props) values[p] = p === 'borderStyle' ? cs.borderTopStyle : cs[p]
  let chain = 1
  for (let n = el; n; n = n.parentElement) chain *= Number(getComputedStyle(n).opacity)
  values.opacityChain = String(Math.round(chain * 1000) / 1000)
  const facts = {
    card: el.matches('.bg-card.rounded-lg'),
    full: el.getAttribute('data-border') === 'full',
    ringed: el.classList.contains('ring-1') || el.classList.contains('ring-2'),
    lift: el.classList.contains('lift'),
    focusVisible: el.matches(':focus-visible'),
  }
  return { tag: el.tagName.toLowerCase(), cls: String(el.getAttribute('class') ?? '').slice(0, 200), values, facts }
}

export function readVars(vars) {
  const cs = getComputedStyle(document.documentElement)
  const probe = document.createElement('div')
  document.body.append(probe)
  const out = {}
  for (const [name, kind] of Object.entries(vars)) {
    probe.style.cssText = kind === 'color' ? `background-color:var(${name})` : `box-shadow:var(${name})`
    out[name] = kind === 'color' ? getComputedStyle(probe).backgroundColor : getComputedStyle(probe).boxShadow
    if (!cs.getPropertyValue(name).trim()) out[name] = null
  }
  probe.remove()
  return out
}

async function act(page, loc, how) {
  if (how === 'hover') {
    await loc.hover()
    await page.waitForTimeout(400)
  } else if (how === 'focus') {
    await loc.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await page.waitForTimeout(200)
  }
}

export async function runProbes({ base, theme, frontend, pagesFile, probes }) {
  const build = buildOf(pagesFile)
  const pages = readPages(pagesFile)
  const { chromium } = playwrightOf(frontend)
  const browser = await chromium.launch({ executablePath: CHROME })
  const result = { theme, base, build, vars: {}, probes: {} }
  for (const probe of probes) {
    const out = (result.probes[probe.name] = {})
    const open = new Map()
    for (const st of probe.states) {
      const pageName = pick(st.page ?? probe.page, build)
      let ctxPage = open.get(pageName)
      if (!ctxPage) {
        ctxPage = await openPage(browser, base + pages[pageName], theme, { hold: pick(probe.hold, build) })
        for (const step of probe.setup ?? []) {
          const target = pick(step, build)
          if (!target) continue
          await ctxPage.page.locator(target).first().click()
          await ctxPage.page.waitForTimeout(500)
        }
        if (!Object.keys(result.vars).length) result.vars = await ctxPage.page.evaluate(readVars, VARS)
        open.set(pageName, ctxPage)
      }
      const { page } = ctxPage
      const selector = pick(st.find, build)
      const loc = page.locator(selector).first()
      if (!(await loc.count())) {
        out[st.state] = { found: false, selector, page: pageName }
        continue
      }
      await act(page, loc, st.act)
      const rec = await loc.evaluate(readElement, PROPS)
      out[st.state] = { found: true, selector, page: pageName, kind: st.kind ?? null, ...rec }
      await page.mouse.move(0, 0)
      await page.waitForTimeout(100)
    }
    for (const { ctx } of open.values()) await ctx.close()
  }
  await browser.close()
  return result
}
