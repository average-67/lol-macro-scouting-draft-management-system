import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/jungle`, 'Jungle')
  await expect(
    page.getByRole('heading', { level: 2, name: 'Where does the jungler start?' }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('the games count opens and closes its list', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/jungle`)
  const count = page
    .getByRole('main')
    .getByRole('button', { name: /^\d+ games?$/ })
    .first()
  await count.click()
  await expect(count).toHaveAttribute('aria-expanded', 'true')
  const list = page.locator(`#${await count.getAttribute('aria-controls')}`)
  await expect(list).toBeVisible()
  await expect(list.locator('li').first()).toBeVisible()
  await count.click()
  await expect(count).toHaveAttribute('aria-expanded', 'false')
  expect(errors).toEqual([])
})
