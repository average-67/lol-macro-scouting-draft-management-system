import { test, expect } from './fixtures'
import { smoke, desktopDark, phoneDark, noOverflow } from './smoke'
import { APP } from './app'

const PATH = `${APP.teamPath}/forecast`

desktopDark()

test('Beat the forecast scores a call against ours, then asks for the next one', async ({
  page,
}) => {
  const errors = await smoke(page, PATH, 'Beat the forecast')
  const search = page.getByRole('searchbox', { name: 'Find a champion' })
  await search.fill('ahri')
  await search.press('Enter')
  await page.getByRole('button', { name: 'Call Ahri' }).click()
  await expect(page.getByText('You said')).toBeVisible()
  await expect(page.getByRole('status').first()).toContainText(/[01]\/1 steps/)
  await page.getByRole('button', { name: 'Next step' }).click()
  await expect(page.getByText(/Call 2 of/)).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  phoneDark()

  test('Beat the forecast fits 390 px', async ({ page }) => {
    const errors = await smoke(page, PATH, 'Beat the forecast')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
