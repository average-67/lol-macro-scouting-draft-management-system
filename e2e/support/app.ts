import type { Page } from '@playwright/test'
import { expect, open, settled, type Journey } from './test'

const team = '/teams/cloud9'
const opponent = 'team-liquid'
const draftPath = `${team}/draft?vs=${opponent}`

const pickBlue = async (page: Page) => {
  await page.getByRole('button', { name: /^Edit side: / }).click()
  await page.getByRole('option', { name: 'Blue' }).click()
}

const sideFilter = (name: string, path: string) => ({
  name: `the side filter on ${name}`,
  path,
  pick: pickBlue,
  url: /side=blue/,
  shows: (page: Page) => page.getByRole('button', { name: 'Edit side: Blue' }),
})

const step = (page: Page, n: number) => page.getByText(`Step ${n}/20, phase 1`)
const noBan = (page: Page) => page.getByRole('button', { name: 'No ban' })
const tab = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Show' }).getByText(name, { exact: true }).click()

const draft: Journey[] = [
  {
    name: 'the draft asks for the opponent first',
    run: async (page) => {
      await open(page, `${team}/draft`)
      await page
        .getByRole('main')
        .getByRole('link', { name: /Team Liquid/ })
        .click()
      await expect(page).toHaveURL(/vs=team-liquid/)
      await expect(page.getByRole('heading', { name: 'Cloud9 bans' })).toBeVisible()
    },
  },
  {
    name: 'a champion is chosen, locked in and undone',
    run: async (page) => {
      await open(page, draftPath)
      await expect(page.getByRole('button', { name: 'Ban', exact: true })).toBeDisabled()
      await page.getByRole('searchbox', { name: 'Find a champion' }).fill('ahr')
      await page.getByRole('button', { name: 'Ahri', exact: true }).click()
      await expect(step(page, 1)).toBeVisible()
      await page.getByRole('button', { name: 'Ban Ahri' }).click()
      await expect(step(page, 2)).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Team Liquid bans' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Ahri, banned this game' })).toBeDisabled()
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(step(page, 1)).toBeVisible()
    },
  },
  {
    name: 'a suggestion fills the seat of its role, and a second click locks it in',
    run: async (page) => {
      await open(page, draftPath)
      for (let n = 1; n <= 6; n += 1) {
        await expect(step(page, n)).toBeVisible()
        await noBan(page).click()
      }
      await expect(page.getByRole('heading', { name: 'Cloud9 picks' })).toBeVisible()
      const top = page.locator('[data-rec=top]')
      await top.click()
      const name = (await top.getAttribute('data-tip'))!.split('\n')[0]!
      const seat = page
        .getByRole('region', { name: 'Cloud9, blue side' })
        .locator('[data-seat]')
        .filter({ hasText: name })
      await expect(seat).toHaveCount(1)
      await top.click()
      await expect(step(page, 8)).toBeVisible()
      await expect(seat).toHaveCount(1)
    },
  },
  {
    name: 'the tabs show counted games, and a ban keeps the open one',
    run: async (page) => {
      await open(page, draftPath)
      const games = page.getByRole('list', { name: 'Team Liquid by game of the series' })
      await expect(games.getByText(/\d+\/\d+/).first()).toBeVisible()
      await tab(page, 'This step')
      const effect = page
        .locator('section')
        .filter({ has: page.getByRole('heading', { name: 'Which ban hurts Team Liquid most?' }) })
      await expect(effect.getByRole('button', { name: /^Ban / }).first()).toBeVisible()
      await expect(effect.getByText(/\d+\/\d+/).first()).toBeVisible()
      await tab(page, 'Comfort picks')
      await noBan(page).click()
      await expect(step(page, 2)).toBeVisible()
      await expect(
        page.getByRole('heading', { name: 'Which comfort picks are left?' }),
      ).toBeVisible()
    },
  },
]

async function killsCounted(page: Page, side: string) {
  await open(page, `${team}/maps?kind=kills${side}`)
  const tip = page.locator('main [data-tip*="Share of their kills"]').first()
  const text = (await tip.getAttribute('data-tip'))!
  return Number(text.match(/\/([\d,]+) kills/)![1]!.replaceAll(',', ''))
}

export const APP = {
  baseURL: 'http://localhost:8100',
  teamPath: team,
  opponent,
  opponentName: 'Team Liquid',
  percentAllowlist: ['0%', '25%', '50%', '75%', '100%'],
  pages: [
    { path: '/teams', heading: 'Choose the team to scout', shows: ['Next matches'] },
    { path: team, heading: 'Scouting Cloud9', shows: ['Games won'] },
    { path: draftPath, heading: 'Draft' },
    { path: `${team}/players`, heading: 'Players', shows: ['Who helps whom?', 'Who played, and when?'] },
    { path: `${team}/champions`, heading: 'Champions', shows: [/^How do they play/] },
    { path: `${team}/items`, heading: 'Items', shows: ['When is the first item finished?'] },
    { path: `${team}/objectives`, heading: 'Objectives', shows: ['What do the big moments bring?'] },
    { path: `${team}/jungle`, heading: 'Jungle', shows: ['Which lane does the jungler help?'] },
    { path: `${team}/economy`, heading: 'Economy', shows: ['When do they win?'] },
    { path: `${team}/maps`, heading: 'Vision and fights', shows: ['Control wards'] },
    { path: `${team}/maps?kind=jungler`, heading: 'Vision and fights', shows: ['Jungler'] },
    { path: `${team}/matchup`, heading: 'Head to head' },
    { path: `${team}/matchup?vs=${opponent}`, heading: 'Cloud9 vs Team Liquid' },
    { path: `${team}/report?vs=${opponent}`, heading: 'Cloud9 vs Team Liquid' },
    {
      path: `${team}/match?match=2026-10-03-cloud9-lyon`,
      heading: 'Match',
      shows: ['First dragon', 'Gold lead'],
    },
    { path: `${team}/forecast`, heading: 'Beat the forecast' },
    {
      path: '/accuracy',
      heading: 'Accuracy',
      shows: [/\d+(\/| of )\d+ calls did better than a guess/],
    },
    { path: '/about', heading: 'About', shows: ['github.com/average-67'] },
    { path: '/privacy', heading: 'Privacy' },
    { path: '/terms', heading: 'Terms', shows: [/isn't endorsed by Riot Games/] },
  ] as { path: string; heading: string; shows?: (string | RegExp)[] }[],
  filters: [
    sideFilter('Start', team),
    sideFilter('Players', `${team}/players`),
    sideFilter('Objectives', `${team}/objectives`),
    sideFilter('Economy', `${team}/economy`),
  ],
  filterJourneys: [
    {
      name: 'the map controls are kept in the address and survive a reload',
      run: async (page) => {
        const button = (name: string | RegExp) =>
          page.getByRole('button', { name, exact: typeof name === 'string' })
        await open(page, `${team}/maps`)
        await pickBlue(page)
        await button('Kills').click()
        await button('Vs league').click()
        await button(/^Laning/).click()
        for (const part of [/side=blue/, /kind=kills/, /view=difference/, /phase=/])
          await expect(page).toHaveURL(part)
        await page.reload()
        await expect(button('Kills')).toHaveAttribute('aria-pressed', 'true')
        await expect(button('Vs league')).toHaveAttribute('aria-pressed', 'true')
      },
    },
    {
      name: 'the kills of the two sides add up to all kills',
      run: async (page) => {
        const all = await killsCounted(page, '')
        const blue = await killsCounted(page, '&side=blue')
        const red = await killsCounted(page, '&side=red')
        expect(Math.min(blue, red)).toBeGreaterThan(0)
        expect(blue + red).toBe(all)
      },
    },
    {
      name: 'a picked champion opens its card and stays in the address',
      run: async (page) => {
        await open(page, `${team}/champions`)
        const tile = page.getByRole('list', { name: 'jungle' }).getByRole('button').first()
        const name = (await tile.getByRole('img').getAttribute('alt'))!
        await tile.click()
        await expect(tile).toHaveAttribute('aria-pressed', 'true')
        await expect(page).toHaveURL(/pick=/)
        await expect(
          page.locator('[data-tile=answer]').getByText(name, { exact: true }),
        ).toBeInViewport()
      },
    },
  ] as Journey[],
  navigation: [
    {
      name: 'the map of a match moves through the game by keyboard',
      run: async (page) => {
        await open(page, `${team}/match?match=2026-10-03-cloud9-lyon`)
        const map = page.locator('[data-tile=map]')
        const time = map.getByRole('slider')
        await time.focus()
        await page.keyboard.press('Home')
        await expect(time).toHaveAttribute('aria-valuenow', '0')
        await map.getByRole('button', { name: /^Next/ }).press('Enter')
        await expect(time).not.toHaveAttribute('aria-valuenow', '0')
        const before = Number(await time.getAttribute('aria-valuenow'))
        await map.getByRole('button', { name: /^Play/ }).press('Enter')
        await expect
          .poll(async () => Number(await time.getAttribute('aria-valuenow')))
          .toBeGreaterThan(before)
        await map.getByRole('button', { name: /^Pause/ }).press('Enter')
      },
    },
    {
      name: 'a last match opens its page, with our lists for each step',
      run: async (page) => {
        await open(page, team)
        await page.locator('[data-tile=matches]').getByRole('link').last().click()
        await expect(page).toHaveURL(/\/match\?match=/)
        await settled(page)
        await page.getByRole('button', { name: 'What we called' }).click()
        await expect(page).toHaveURL(/tab=calls/)
        await expect(
          page
            .locator('[data-tile=called]')
            .getByText(/^\d+%$/)
            .first(),
        ).toBeVisible()
        await expect(
          page
            .locator('[data-tile=steps]')
            .getByText(/, step \d+: \d+\w\w on our list/)
            .first(),
        ).toBeVisible()
      },
    },
  ] as Journey[],
  draft,
  forecast: {
    path: `${team}/forecast`,
    call: async (page: Page) => {
      const search = page.getByRole('searchbox', { name: 'Find a champion' })
      await search.fill('ahri')
      await search.press('Enter')
      await page.getByRole('button', { name: 'Call Ahri' }).click()
    },
    more: [] as Journey[],
  },
}
