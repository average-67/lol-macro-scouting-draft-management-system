import { expect, test } from './fixtures'
import { APP } from './app'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('an unknown address shows the 404 page', async ({ page }) => {
  const errors = await smoke(page, '/nope', 'Page not found')
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: 'Start' })).toHaveAttribute('href', '/')
  await expect(main.getByRole('link', { name: 'Draft board' })).toHaveAttribute(
    'href',
    `${APP.teamPath}/draft`,
  )
  expect(errors).toEqual([])
})

test('the Start link leaves the 404 page', async ({ page }) => {
  await smoke(page, '/nope', 'Page not found')
  await page.getByRole('main').getByRole('link', { name: 'Start' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Choose the team to scout' }),
  ).toBeVisible()
})

test('an unknown team shows a message', async ({ page }) => {
  const errors = watch(page)
  await open(page, '/teams/not-a-team')
  await expect(page.getByRole('heading', { level: 1, name: 'Team not found' })).toBeVisible()
  expect(errors.filter((error) => error.startsWith('exception:'))).toEqual([])
})
