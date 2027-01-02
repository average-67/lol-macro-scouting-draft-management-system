import { render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { type HabitsOut, type Option, WhyCode } from '@/api/generated'
import { Answer, banWords, useWaits } from '@/components/start/answer'
import type { PageSearch } from '@/lib/nav/page-search'

const answer = (data: unknown) => ({ isPending: false, data: { status: 200, data } })
const rate = { count: 9, total: 12 }
const option = (champion: string) => ({ champion, rate, why: [] })

const champion = (name: string, count: number) => ({
  champion: name,
  picked: { count, total: 40 },
  won: { count: 1, total: count },
  banned_against: { count: 4, total: 40 },
})
const habits = {
  games: 40,
  record: { games: { count: 9, total: 40 } },
  champions: [champion('Vi', 9), champion('Azir', 20), champion('Jax', 0)],
} as unknown as HabitsOut

type LinkProps = { search?: PageSearch; children?: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ search, children }: LinkProps) => <a href={`?${search?.window}`}>{children}</a>,
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useChampions: () => answer([]),
  useForecastRoute: (team: string) =>
    answer({ bans: (team === 'lyon' ? ['Azir', 'Vi'] : ['Jax', 'Ahri']).map(option) }),
  useLines: () => answer({ target: [] }),
}))
const state = vi.hoisted(() => ({ us: 'cloud9' as string | undefined }))
vi.mock('@/components/start/use-us', () => ({ useUs: () => state.us }))
vi.mock('@/hooks/data/use-teams', async () => (await import('../../helpers/links-mock')).teams)
vi.mock('@/hooks/address/use-links', async () => (await import('../../helpers/links-mock')).links)
vi.mock('@/hooks/data/use-lineup', () => ({ useLineup: () => ({ lineup: [] }) }))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRow: () => undefined }))
vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/layout/names', () => ({
  ChampionName: ({ name }: { name: string }) => <>{name}</>,
  PlayerName: () => null,
}))

it('keeps the chosen games on the way to Draft and Head to head', () => {
  render(<Answer team="lyon" window="2026" h={habits} />)
  expect(screen.getByRole('link', { name: /Try the draft/ }).getAttribute('href')).toBe('?2026')
  const waits = renderHook(() => useWaits('lyon', '2026')).result.current ?? []
  expect(waits.map((w) => w.name)).toEqual(['They ban', 'Then ban'])
  for (const { call } of waits) expect(call.page).toMatchObject({ search: { window: '2026' } })
})

it('shows the champion they pick most while no opponent is set', () => {
  state.us = undefined
  render(<Answer team="lyon" window="2026" h={habits} />)
  expect(screen.getByText('Main pick of lyon')).toBeTruthy()
  expect(screen.getByText('Azir')).toBeTruthy()
  expect(screen.getByText('Most picked')).toBeTruthy()
  expect(screen.getByText('Without it 40%')).toBeTruthy()
  state.us = 'cloud9'
})

it('names what the number of a ban counts', () => {
  const words = (code: WhyCode) => {
    const why = [{ code: WhyCode.team_banned_series }, { code, subject: 'Blaber', rate }]
    return banWords({ why } as unknown as Option, 'Cloud9', 'LYON')
  }
  expect(words(WhyCode.in_player_pool)).toBe('Blaber plays it')
  expect(words(WhyCode.team_bans_phase)).toBe('LYON bans it')
  expect(words(WhyCode.banned_against_us)).toBe('Teams ban it against Cloud9')
  expect(banWords({ why: [] }, 'Cloud9', 'LYON')).toBeUndefined()
})
