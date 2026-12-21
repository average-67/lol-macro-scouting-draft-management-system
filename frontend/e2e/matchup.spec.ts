import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

const HEAD = new RegExp('^Cloud9 \\(opponent\\) vs Team Liquid')
const path = `${APP.teamPath}/matchup?vs=${APP.opponent}`

test('loads for Cloud9 against Team Liquid', async ({ page }) => {
  const errors = await smoke(page, path, HEAD)
  await expect(
    page.getByRole('heading', { level: 2, name: 'What will Cloud9 ban first?' }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('asks for your team when none is set', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/matchup`)
  await expect(page.getByRole('heading', { level: 1, name: 'Head to head' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Pick your team' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Search teams' }).fill('Liquid')
  await page.getByRole('button', { name: /^Team Liquid/ }).click()
  await expect(page).toHaveURL(/vs=team-liquid/)
  await expect(page.getByRole('heading', { level: 1, name: HEAD })).toBeVisible()
  expect(errors).toEqual([])
})

test('Clear your team goes back', async ({ page }) => {
  const errors = watch(page)
  await open(page, path)
  await page.getByRole('button', { name: 'Clear your team' }).click()
  await expect(page).not.toHaveURL(/vs=/)
  await expect(page.getByRole('heading', { level: 1, name: 'Head to head' })).toBeVisible()
  expect(errors).toEqual([])
})
