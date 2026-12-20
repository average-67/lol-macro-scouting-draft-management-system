import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { open, setTheme } from './helpers'

const ring = (input: Locator) =>
  input.evaluate((el) => {
    const outlined = [el, el.closest('label')]
      .map((n) => (n ? getComputedStyle(n) : null))
      .find((s) => s && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2)
    return outlined ? { width: outlined.outlineWidth, colour: outlined.outlineColor } : null
  })

const sizes = [
  { width: 1440, height: 900 },
  { width: 375, height: 800 },
]

for (const theme of ['dark', 'light']) {
  for (const size of sizes) {
    test(`the team list search shows a focus ring, ${theme}, ${size.width}px`, async ({ page }) => {
      await setTheme(page, theme)
      await page.setViewportSize(size)
      await open(page, '/teams')
      const input = page.getByRole('textbox', { name: 'Search teams' })
      await page.keyboard.press('Tab')
      await input.focus()
      await expect.poll(() => ring(input)).not.toBeNull()
    })

    test(`the filter search shows a focus ring, ${theme}, ${size.width}px`, async ({ page }) => {
      await setTheme(page, theme)
      await page.setViewportSize(size)
      await open(page, APP.anyPage)
      if (size.width < 640) {
        await page.getByRole('button', { name: /^Filters \d+$/ }).click()
        await page
          .getByRole('dialog', { name: 'Filters' })
          .getByRole('button', { name: /^Season: / })
          .click()
      } else {
        await page.getByRole('button', { name: /^Edit season: / }).click()
      }
      const input = page.getByRole('combobox', { name: 'Search season' })
      await expect(input).toBeFocused()
      await expect.poll(() => ring(input)).not.toBeNull()
    })
  }
}
