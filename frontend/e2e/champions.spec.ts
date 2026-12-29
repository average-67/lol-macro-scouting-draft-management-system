import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/champions`, 'Champions')
  await expect(page.getByRole('heading', { level: 3, name: 'Who plays it' }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('picking a champion opens its card and keeps it in the address', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/champions`)
  const jungle = page.getByRole('region', { name: 'jungle' }).getByRole('button').first()
  const name = (await jungle.getAttribute('aria-label'))!.split(',')[0]
  await jungle.click()
  await expect(jungle).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/pick=/)
  await expect(page.getByRole('heading', { name, exact: true }).first()).toBeInViewport()
  expect(errors).toEqual([])
})
