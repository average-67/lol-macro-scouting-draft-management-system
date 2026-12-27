import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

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
  await page.getByRole('button', { name: 'Blue', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Blue', exact: true })).toHaveAttribute(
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
  await expect(page).toHaveURL(/side=blue/)
  await expect(page).toHaveURL(/kind=kills/)
  await page.getByRole('button', { name: 'Vs league', exact: true }).click()
  await expect(page).toHaveURL(/view=difference/)
  await page.getByRole('button', { name: /^Laning/ }).click()
  await expect(page).toHaveURL(/phase=/)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Kills', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Vs league', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(errors).toEqual([])
})

test('a new kind changes the card that is there', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/maps`)
  const title = page.getByRole('heading', { name: /^Where are their/ })
  await expect(title).toHaveText(/control wards/)
  const card = await title.elementHandle()
  await page.getByRole('button', { name: 'Kills', exact: true }).click()
  await expect(title).toHaveText(/kills/)
  expect(await card!.evaluate((n) => n.isConnected)).toBe(true)
  expect(errors).toEqual([])
})

test('one side is counted over the games of that side', async ({ page }) => {
  const games = async (side: string) => {
    await open(page, `${APP.teamPath}/maps?kind=kills${side}`)
    const caption = page.getByText(/^[\d.]+ a game, [\d,]+ games$/).first()
    return Number((await caption.textContent())!.match(/, ([\d,]+) games/)![1].replace(',', ''))
  }
  const [both, blue, red] = [await games(''), await games('&side=blue'), await games('&side=red')]
  expect(blue).toBeGreaterThan(0)
  expect(red).toBeGreaterThan(0)
  expect(blue + red).toBe(both)
})
