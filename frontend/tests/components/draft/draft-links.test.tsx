import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Ledger, StepOptions } from '@/api/generated'
import { ComfortLeft, LaneAnswers, Plan } from '@/components/draft/ledger'
import { Replies } from '@/components/draft/replies'
import { SeriesPools } from '@/components/draft/series-pools'
import { WhyText } from '@/components/shared/why-text'

vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))

afterEach(cleanup)

const hrefs = (name: string) =>
  screen.getAllByRole('link', { name }).map((a) => a.getAttribute('href'))

const ledger = {
  answers_left: [
    {
      team: 'them',
      champion: 'Azir',
      role: 'mid',
      gone: ['Zed'],
      open: [{ champion: 'Ahri', edge_gold: 300, lane_games: 10, met: { count: 0, total: 0 } }],
    },
  ],
  comfort_left: { them: [{ player: 'Faker', champions: ['Lux'], denied: [] }] },
  coverage: {},
  pool_by_game: [{ team: 'them', player: 'Faker', game_number: 1, open: 3, pool: 5 }],
} as unknown as Ledger

it('links each name of the lane answers to the team it belongs to', () => {
  render(
    <>
      <Plan l={ledger} us="us" />
      <LaneAnswers l={ledger} us="us" them="them" />
    </>,
  )
  expect(hrefs('Azir')).toContain('/them/champions/Azir')
  expect(hrefs('Ahri')).toContain('/us/champions/Ahri')
  expect(hrefs('Zed')).toEqual(['/us/champions/Zed'])
  expect(hrefs('them')).toContain('/them')
})

it('links the comfort picks, their players and the usual replies', () => {
  const o = { kind: 'pick', after_pick: [{ champion: 'Vi', rate: { count: 3, total: 9 } }] }
  render(
    <>
      <ComfortLeft l={ledger} />
      <SeriesPools l={ledger} name={(s) => s} />
      <Replies o={o as unknown as StepOptions} of="them" />
    </>,
  )
  expect(hrefs('Faker')).toContain('/them/players/Faker')
  expect(hrefs('Lux')).toEqual(['/them/champions/Lux'])
  expect(hrefs('Vi')).toEqual(['/them/champions/Vi'])
})

it('links the name in a reason to the side it belongs to', () => {
  const teams = { of: 'us', vs: 'them' }
  render(
    <>
      <WhyText w={{ code: 'player_plays', subject: 'Berserker' }} teams={teams} />
      <WhyText w={{ code: 'in_player_pool', subject: 'Faker' }} teams={teams} />
      <WhyText w={{ code: 'pair_with', subject: 'Vi' }} teams={teams} />
      <WhyText w={{ code: 'enemy_answers', subject: 'Azir' }} teams={teams} />
    </>,
  )
  expect(hrefs('Berserker')).toEqual(['/us/players/Berserker'])
  expect(hrefs('Faker')).toEqual(['/them/players/Faker'])
  expect(hrefs('Vi')).toEqual(['/us/champions/Vi'])
  expect(hrefs('Azir')).toEqual(['/them/champions/Azir'])
})
