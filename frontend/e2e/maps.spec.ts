import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/maps`, 'Vision and fights')
  await expect(page.getByRole('button', { name: 'Control wards', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kills', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Deaths', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('the map controls select a side and event', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/maps`)
  await page.getByRole('button', { name: 'Blue side', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Blue side', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Both sides', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await page.getByRole('button', { name: 'Kills', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Kills', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(errors).toEqual([])
})
