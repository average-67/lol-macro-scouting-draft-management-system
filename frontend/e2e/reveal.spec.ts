import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

test.use({ reducedMotion: 'no-preference' })

const CARDS = '.bg-card.rounded-lg, .reveal'
const LONG = [APP.teamPath, APP.anyPage]
const PHONE = { name: '375', width: 375, height: 812 }

const opacities = (page: Page, belowFold = false) =>
  page
    .locator(CARDS)
    .evaluateAll(
      (els, below) =>
        els
          .filter(
            (e) => e.checkVisibility() && (!below || e.getBoundingClientRect().top > innerHeight),
          )
          .map((e) => Number(getComputedStyle(e).opacity)),
      belowFold,
    )

async function scrollToBottom(page: Page) {
  for (let y = 0; ; y += 300) {
    const end = await page.evaluate((to) => {
      scrollTo(0, to)
      return to >= document.documentElement.scrollHeight - innerHeight
    }, y)
    await page.waitForTimeout(80)
    if (end) return
  }
}

const runs = [
  ...APP.routes.map((route) => ({ route, vp: VIEWPORTS[0] })),
  ...LONG.map((route) => ({ route, vp: PHONE })),
]

for (const { route, vp } of runs) {
  test(`${route} at ${vp.name}: cards reveal on scroll and none stays hidden`, async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('intro-seen', '1'))
    await page.setViewportSize(vp)
    await open(page, route)
    if (LONG.includes(route)) {
      const below = await opacities(page, true)
      expect(below.length, 'cards below the fold').toBeGreaterThan(0)
      expect(Math.min(...below)).toBeLessThan(1)
    }
    await scrollToBottom(page)
    await page.waitForTimeout(1500)
    await expect.poll(() => opacities(page).then((o) => o.filter((v) => v < 1))).toEqual([])
  })
}
