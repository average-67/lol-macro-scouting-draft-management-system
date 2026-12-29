import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { BucketRow, ChampionStat } from '@/api/generated'
import { BanImpact } from '@/components/shared/ban-impact'
import { fearlessSentence } from '@/components/draft/draft-calls'
import { entries, GameGrid, markFresh } from '@/components/draft/game-grid'
import { banRows } from '@/lib/draft/ban-impact'

vi.mock('@/api/generated', () => ({ useChampions: () => ({ data: undefined }) }))
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))
vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)

const rate = (count: number, total: number) => ({ count, total })
const stat = (champion: string, banned: [number, number] | null) =>
  ({
    champion,
    ban_impact: banned && { banned: rate(...banned), open: rate(6, 10), code: 'no_clear_drop' },
  }) as unknown as ChampionStat

describe('game grid', () => {
  it('marks a champion only the first time it joins after game 1', () => {
    const cell = (...names: string[]) =>
      entries(names.map((c) => ({ champion: c, rate: rate(1, 9) })))
    const marked = markFresh([cell('Azir'), cell('Azir', 'Jinx'), cell('Jinx', 'Vi')])
    expect(marked.map((c) => c.filter((e) => e.fresh).map((e) => e.champion))).toEqual([
      [],
      ['Jinx'],
      ['Vi'],
    ])
  })

  it('shows the count behind every champion and a dash for a missing answer', () => {
    render(
      <GameGrid
        label="By game"
        of="them"
        columns={[{ title: 'Game 1', note: '9 games' }, { title: 'Game 2' }]}
        rows={[{ name: 'Picks', cells: [[{ champion: 'Azir', share: rate(5, 9) }], undefined] }]}
      />,
    )
    const cells = within(screen.getByRole('table', { name: 'By game' })).getAllByRole('cell')
    expect(cells.map((c) => c.textContent)).toEqual(['', '5/9', '—'])
    expect(screen.getByRole('link', { name: 'Azir' }).getAttribute('href')).toBe(
      '/them/champions/Azir',
    )
  })
})

describe('what if we ban it', () => {
  it('leaves out champions that are gone or were never banned, most banned first', () => {
    const rows = banRows(
      [stat('Azir', [1, 3]), stat('Jinx', [2, 7]), stat('Vi', [1, 9]), stat('Gnar', null)],
      new Set(['Vi']),
    )
    expect(rows.map((r) => r.champion)).toEqual(['Jinx', 'Azir'])
  })

  it('shows both records and bans on click', () => {
    const onBan = vi.fn()
    render(
      <BanImpact champions={[stat('Jinx', [2, 8])]} gone={new Set()} name="T1" onBan={onBan} />,
    )
    const ban = screen.getByRole('button', { name: /Jinx/ })
    const row = ban.closest('li')!
    expect(row.textContent).toContain('2/8')
    expect(row.textContent).toContain('6/10')
    ban.click()
    expect(onBan).toHaveBeenCalledWith('Jinx')
  })
})

it('names a game only with 8 or more games where the champion was open', () => {
  const row = {
    champion: 'Azir',
    team: [rate(9, 12), rate(5, 10), rate(2, 4), rate(0, 0), rate(0, 0)],
  } as unknown as BucketRow
  expect(fearlessSentence([row])).toBe(
    'Their most picked or banned champion: Azir in game 1 (9 of 12 games where it was open).',
  )
})
