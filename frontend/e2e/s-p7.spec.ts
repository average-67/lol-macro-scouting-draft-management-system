import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

for (const path of ['maps', 'draft', 'matchup']) {
  test(`${path} asks /filters once per window`, async ({ page }) => {
    const sent: string[] = []
    const aborted: string[] = []
    const filters = (u: string) => new URL(u).pathname === `/api/teams/${APP.team}/filters`
    page.on('request', (r) => filters(r.url()) && sent.push(new URL(r.url()).search))
    page.on('requestfailed', (r) => filters(r.url()) && aborted.push(new URL(r.url()).search))
    await open(page, `${APP.teamPath}/${path}`)
    expect(sent.length).toBeGreaterThan(0)
    expect(new Set(sent).size).toBe(sent.length - aborted.length)
  })
}
