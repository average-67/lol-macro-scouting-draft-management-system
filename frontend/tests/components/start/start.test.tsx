import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RepeatsList } from '@/components/start/repeats'
import { DraftDetail } from '@/components/start/draft-detail'
import { leaguesOf } from '@/components/start/league-presence'
import type { HabitsOut } from '@/api/generated'

vi.mock('@/components/start/habits-extra', () => ({ HabitsExtra: () => null }))
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/lane-leaders', () => ({ LaneLeaders: () => null }))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)

const r = (champion: string, count: number) => ({
  champion,
  kind: 'pick' as const,
  rate: { count, total: 20 },
  league: { count: 100, total: 1000 },
})

describe('Start', () => {
  it('shows the first four repeats of a kind with x of n', () => {
    const names = ['Ahri', 'Jax', 'Lux', 'Zed', 'Vi']
    const h = {
      window: '2026',
      games: 20,
      repeats: names.map((c, i) => r(c, 12 - i)),
    } as unknown as HabitsOut
    render(<RepeatsList h={h} />)
    const picks = screen.getByRole('list', { name: 'Picks that repeat' })
    expect(within(picks).getAllByRole('listitem')).toHaveLength(4)
    expect(within(picks).getByText('12/20')).toBeTruthy()
    expect(within(picks).queryByText('Vi')).toBeNull()
    expect(within(picks).getByRole('link', { name: 'Ahri' }).getAttribute('href')).toBe(
      '/own/champions/Ahri',
    )
  })
  it('leaves what the repeats card says out of the champion cards', () => {
    const stat = (champion: string) => ({
      champion,
      picked: { count: 9, total: 20 },
      banned: { count: 0, total: 20 },
      won: { count: 5, total: 9 },
      banned_against: { count: 0, total: 20 },
      league: { count: 100, total: 1000 },
    })
    const h = {
      window: '2026',
      games: 20,
      repeats: [r('Ahri', 9)],
      champions: [stat('Ahri'), stat('Jax')],
      first_bans: [],
      first_picks: [],
      record: { blue: { count: 1, total: 2 }, red: { count: 1, total: 2 } },
    } as unknown as HabitsOut
    render(<DraftDetail h={h} />)
    const leans = screen.getByRole('list', { name: 'Champions they pick' })
    expect(within(leans).getByText('Jax')).toBeTruthy()
    expect(within(leans).queryByText('Ahri')).toBeNull()
    const table = screen.getByRole('table')
    expect(within(table).getByRole('link', { name: 'Jax' }).getAttribute('href')).toBe(
      '/own/champions/Jax',
    )
  })
  it('prefers the team leagues and falls back to event slugs', () => {
    const events = [
      { value: 'lec-spring-2026' },
      { value: 'lec-winter-2026' },
      { value: 'lck-cup' },
    ]
    expect(leaguesOf([{ value: 'EMEA Masters' }], events)).toEqual(['EMEA Masters'])
    expect(leaguesOf([], events)).toEqual(['LEC', 'LCK'])
  })
})
