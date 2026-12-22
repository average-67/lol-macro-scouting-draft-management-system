import { expect, test } from './fixtures'
import { APP } from './app'
import { percentsWithoutSample } from './helpers'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('loads', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'Accuracy')
  for (const name of ['Draft', 'Head to head', 'Shown as a record', 'Check a claim'])
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  await expect(page.getByText(/\d+ of \d+ calls did better than a guess/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('a claim can be checked', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'Accuracy')
  const claim = page.getByRole('heading', { level: 2, name: 'Check a claim' }).locator('..')
  const check = claim.getByRole('button', { name: 'Check', exact: true })
  await expect(check).toBeDisabled()
  await claim.getByRole('combobox', { name: 'Team' }).fill('Cloud9')
  await claim.getByRole('textbox', { name: 'Player' }).fill('Blaber')
  await claim.getByRole('textbox', { name: 'Champion' }).fill('Lee Sin')
  await expect(check).toBeEnabled()
  await check.click()
  await expect(claim).toContainText(/Played in|No games found for that claim/)
  expect(errors).toEqual([])
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
})
