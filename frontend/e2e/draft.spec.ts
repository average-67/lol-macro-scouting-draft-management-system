import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

// us = the opponent in the URL, them = the scouted team; the default series is best of 3.
const US = 'Cloud9 Kia'

async function playGame(page: Page, from = 1) {
  for (let step = from; step <= 20; step += 1) {
    await expect(page.getByText(`Step ${step} of 20`)).toBeVisible()
    await page.locator('[data-rec=top]').click()
  }
  await expect(page.getByText(/is drafted\. Who won\?/)).toBeVisible()
  // a full game always has their picks, so the written counter-plan and its reason for no win chance show
  await expect(page.getByRole('heading', { name: 'Counter-plan' })).toBeVisible()
  await expect(page.getByText('There is no live win chance here')).toBeVisible()
}

test('Draft board: plays a best of 3 from the top recommendations, locks picks, undoes, ends the series', async ({ page }) => {
  test.setTimeout(240_000)
  const errors = watch(page)
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/draft?team=${APP.team}&opponent=${APP.opponent}`)
  await expect(page.getByRole('group', { name: 'Series' }).getByRole('button', { name: 'Best of 3' })).toHaveAttribute('aria-pressed', 'true')

  // Undo takes one step back.
  for (const step of [1, 2, 3]) {
    await expect(page.getByText(`Step ${step} of 20`)).toBeVisible()
    await page.locator('[data-rec=top]').click()
  }
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Step 3 of 20')).toBeVisible()
  await page.locator('[data-rec=top]').click()
  await expect(page.getByText('Step 4 of 20')).toBeVisible()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByText('Step 1 of 20')).toBeVisible()

  // Game 1.
  await playGame(page)
  await page.getByRole('button', { name: `${US} won` }).click()
  await page.getByRole('button', { name: 'Start game 2' }).click()

  // Game 2 starts with game 1's picks locked, and the pool says so.
  const game2 = page.getByRole('tab', { name: /Game 2/ })
  await expect(game2).toContainText('live')
  await expect(game2.locator('[title^="Locked going in"]')).toHaveAttribute('title', /Locked going in: .+/)
  await expect(game2).not.toContainText('Nothing locked yet')
  await expect(page.getByText('Step 1 of 20')).toBeVisible()
  await playGame(page)
  await page.getByRole('button', { name: `${US} won` }).click()

  // Two wins in a best of 3 end it.
  await expect(page.getByText(/Series over: Cloud9 Kia 2 to 0/)).toBeVisible()
  expect(errors).toEqual([])
})
