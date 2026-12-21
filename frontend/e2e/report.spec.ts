import { test, expect } from './fixtures'
import { open, percentsWithoutSample, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

const TITLE = /^Cloud9 \(opponent\) vs Team Liquid/
const path = `${APP.teamPath}/report?vs=${APP.opponent}`

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, path, TITLE)
  await expect(page.getByRole('heading', { level: 2, name: 'Main calls' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Bans and picks' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the opponent picker changes the opponent', async ({ page }) => {
  const errors = watch(page)
  await open(page, path)
  await page.getByRole('button', { name: 'Your team: Team Liquid' }).click()
  await page.getByRole('combobox', { name: 'Search your team' }).fill('Fly')
  await page.getByRole('option', { name: 'FlyQuest' }).click()
  await expect(page).toHaveURL(/vs=flyquest/)
  await expect(page.getByRole('heading', { level: 1, name: /vs FlyQuest/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('prints without errors', async ({ page }) => {
  const errors = watch(page)
  await open(page, path)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { level: 2, name: 'Main calls' })).toBeVisible()
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
  expect(errors).toEqual([])
  await page.emulateMedia({ media: 'screen' })
})
