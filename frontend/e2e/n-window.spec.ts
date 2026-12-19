import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS } from './helpers'
import { splitWindow } from '../src/lib/nav/window'

const team = APP.team
const DATA = /\/api\/teams\/[^/]+\/(players|objectives|economy|maps\/\w+|matchup|sheet)(\?|$)/

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

const metaOf = async (page: Page) =>
  (await (await page.request.get(`/api/teams/${team}/filters`)).json()).meta.value as string

const watchScopes = (page: Page, data = DATA) => {
  const windows = new Set<string>()
  const asked: string[] = []
  page.on('request', (r) => {
    if (data.test(r.url())) asked.push(r.url())
  })
  page.on('response', async (r) => {
    if (!data.test(r.url()) || r.status() !== 200) return
    const body = await r.json().catch(() => undefined)
    if (body?.scope?.window) windows.add(body.scope.window)
  })
  return { windows, asked }
}

test('the same URL names the same window on every page but Start', async ({ page }) => {
  const meta = await metaOf(page)
  const seen = watchScopes(page, new RegExp(`${DATA.source}|/api/teams/[^/]+/habits$`))
  for (const path of [
    '/draft',
    '/players',
    '/jungle',
    '/objectives',
    '/maps',
    '/economy',
    '/matchup?vs=lyon',
    '/report?vs=lyon',
  ]) {
    await page.goto(`/teams/${team}${path}`)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect(seen.asked.length).toBeGreaterThan(0)
  expect(seen.asked.every((u) => !new URL(u).searchParams.has('window'))).toBe(true)
  expect([...seen.windows]).toEqual([meta])
})

test('Vision and fights loads with no window in the URL', async ({ page }) => {
  const meta = await metaOf(page)
  const seen = watchScopes(page)
  await page.goto(`/teams/${team}/maps`)
  await expect(page.locator('main canvas, main svg, main img').first()).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(seen.asked.filter((u) => /\/maps\//.test(u)).length).toBeGreaterThan(0)
  expect(seen.asked.every((u) => !u.includes('window='))).toBe(true)
  expect([...seen.windows]).toEqual([meta])
  const { from, to } = splitWindow(meta)
  await expect(
    page.getByRole('button', {
      name: `Edit patch: Patch: ${from === to ? from : `${from}–${to}`}`,
    }),
  ).toBeVisible()
})

test('Start asks in all games, the other pages in the window of the URL', async ({ page }) => {
  const start = watchScopes(page)
  await page.goto(`/teams/${team}`)
  await page.waitForLoadState('networkidle')
  expect(start.asked.length).toBeGreaterThan(0)
  expect(start.asked.every((u) => new URL(u).searchParams.get('window') === 'all')).toBe(true)
  const next = watchScopes(page)
  await page.goto(`/teams/${team}/players`)
  await page.waitForLoadState('networkidle')
  const players = next.asked.filter((u) => /\/players(\?|$)/.test(u))
  expect(players.length).toBeGreaterThan(0)
  expect(players.every((u) => !new URL(u).searchParams.has('window'))).toBe(true)
})

test('the report opens the draft saved under the window of the URL, never one resolved from /filters', async ({
  page,
}) => {
  const meta = await metaOf(page)
  const kept = 'Draft saved with no window in the link'
  const wrong = 'Draft saved under the resolved window'
  const draft = (text: string) => ({ text: { 'tendencies/title': text } })
  await page.addInitScript(
    ([defaultKey, metaKey, a, b]) => {
      if (localStorage.getItem(defaultKey)) return
      localStorage.setItem(defaultKey, a)
      localStorage.setItem(metaKey, b)
    },
    [
      `report-draft:lol:${team}:lyon:default`,
      `report-draft:lol:${team}:lyon:${meta}`,
      JSON.stringify(draft(kept)),
      JSON.stringify(draft(wrong)),
    ],
  )
  let release = () => {}
  const held = new Promise<void>((r) => (release = r))
  await page.route(new RegExp(`/api/teams/${team}/filters(\\?|$)`), async (route) => {
    await held
    await route.fallback()
  })
  const sheet = page.waitForResponse((r) => /\/sheet\?/.test(r.url()) && r.status() === 200)
  await page.goto(`/teams/${team}/report?vs=lyon`)
  await sheet
  await expect(page.getByText(kept).first()).toBeVisible({ timeout: 20_000 })
  release()
  await page.waitForLoadState('networkidle')
  await expect(page.getByText(kept).first()).toBeVisible()
  await expect(page.getByText(wrong)).toHaveCount(0)
})
