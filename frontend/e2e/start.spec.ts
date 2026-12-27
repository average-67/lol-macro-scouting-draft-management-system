import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { noOverflow, smoke, desktopDark, phoneDark } from './smoke'
import { APP } from './app'

desktopDark()

test('Start loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, APP.teamPath, 'Scouting Cloud9')
  await expect(page.getByText('Games won')).toBeVisible()
  expect(errors).toEqual([])
})

test('side filter updates URL and page', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.teamPath)
  const blue = page
    .getByRole('list', { name: 'Active filters' })
    .getByRole('button', { name: 'Blue' })
  await blue.click()
  await expect(page).toHaveURL(/side=blue/)
  await expect(blue).toHaveAttribute('data-state', 'on')
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  phoneDark()

  test('Start fits 390 px', async ({ page }) => {
    const errors = await smoke(page, APP.teamPath, 'Scouting Cloud9')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})

test('the keyboard can skip the menu', async ({ page }) => {
  await open(page, APP.teamPath)
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to the page' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})
