import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ChampionStat, Ledger, MatchupOut, Option } from '@/api/generated'
import { Lanes, SeriesPlan, SeriesStart } from '@/components/draft/series-card'
import { BanImpact } from '@/components/shared/ban-impact'
import { Meetings, Options } from '@/components/matchup/matchup-blocks'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { LeaguePresence } from '@/components/champions/league-presence'

const rate = { count: 9, total: 12 }
const answer = (data: unknown) => ({ isPending: false, data: { status: 200, data } })

vi.mock('@/api/generated', async (orig) => ({
  ...(await orig<object>()),
  useFilterValues: () => answer({ leagues: [{ value: 'LCS' }], events: [], patches: [] }),
  usePresence: () =>
    answer({ games: 12, champions: [{ champion: 'Varus', picked: 5, banned: 1 }] }),
  useLaneCounters: () =>
    answer({
      role: 'mid',
      stronger: [{ champion: 'Ahri', edge_gold: 300, own_games: 9, met: { count: 0, total: 0 } }],
    }),
}))
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)
vi.mock('@/hooks/use-carried-search', () => ({ useCarriedSearch: () => ({ vs: 'them' }) }))
vi.mock('@/components/filters/select', () => ({ Select: () => null }))
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/champion-icon', () => ({
  ChampionIcon: () => null,
  WideArt: () => null,
}))

const jax = {
  champion: 'Jax',
  ban_impact: { banned: rate, open: rate, code: 'x' },
} as unknown as ChampionStat

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

afterEach(cleanup)

const hrefs = (name: string) =>
  screen.getAllByRole('link', { name }).map((a) => a.getAttribute('href'))

it('links the lane answers to the other team', () => {
  render(<LaneLeaders champion="Azir" />)
  fireEvent.click(screen.getByRole('button', { name: 'Lane answers' }))
  expect(hrefs('Ahri')).toEqual(['/them/champions/Ahri'])
})

it('links the league rows and the bans that hurt', () => {
  render(
    <>
      <LeaguePresence team="own" />
      <BanImpact champions={[jax]} of="them" name="Them" />
    </>,
  )
  expect(hrefs('Varus')).toEqual(['/own/champions/Varus'])
  expect(hrefs('Jax')).toEqual(['/them/champions/Jax'])
})

it('links the likeliest options, their reasons and the picks of both teams', () => {
  const slugs = { team: 'a', opponent: 'b' }
  const h = {
    games: rate,
    series_won: rate,
    first_pick: rate,
    blue: rate,
    red: rate,
    team_picks: [{ champion: 'Vi', rate }],
    opponent_picks: [{ champion: 'Zed', rate }],
  } as unknown as NonNullable<MatchupOut['head_to_head']>
  const option = { champion: 'Lux', role: 'mid', why: [{ code: 'player_plays', subject: 'Loki' }] }
  render(
    <>
      <Options
        options={[option as unknown as Option]}
        pending={false}
        teams={{ of: 'a', vs: 'b' }}
      />
      <Meetings h={h} team="Alpha" opponent="Beta" slugs={slugs} />
    </>,
  )
  expect(hrefs('Lux')).toEqual(['/a/champions/Lux'])
  expect(hrefs('Loki')).toEqual(['/a/players/Loki'])
  expect(hrefs('Vi')).toEqual(['/a/champions/Vi'])
  expect(hrefs('Zed')).toEqual(['/b/champions/Zed'])
  expect(hrefs('a')).toContain('/a')
})

it('links the lanes, the sides of the series and the plan', () => {
  const l = {
    state: { wins: {}, over: false, game_number: 1, locked: [] },
    side_by_game: [{ game_number: 1, blue: 'us', first_pick: 'them' }],
    new_on_stage: [{ game_number: 2, team: 'them', new: ['Yone'], picks: 5 }],
    plan: {
      them: [
        {
          game_number: 2,
          forecast: { bans: [{ champion: 'Bard', rate, why: [] }], first_picks: [] },
          goals: [],
          pressure: { player: 'Faker', open: rate },
        },
      ],
    },
  } as unknown as Ledger
  const lanes = [
    { role: 'mid' as const, champions: { them: 'Azir' }, edge_gold: 10, met: rate, rank: 2 },
  ]
  render(
    <>
      <Lanes lanes={lanes} />
      <SeriesStart l={l} name={(s) => s} />
      <SeriesPlan l={l} name={(s) => s} />
    </>,
  )
  expect(hrefs('Azir')).toEqual(['/them/champions/Azir'])
  expect(hrefs('Yone')).toEqual(['/them/champions/Yone'])
  expect(hrefs('Bard')).toEqual(['/them/champions/Bard'])
  expect(hrefs('Faker')).toEqual(['/them/players/Faker'])
  expect(hrefs('us')).toContain('/us')
})
