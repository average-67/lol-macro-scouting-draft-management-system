import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ItemsOut, PlayerItems } from '@/api/generated'
import type { HeroStat } from '@/components/shared/cards/hero'

const state = vi.hoisted(() => ({ search: {} as { item?: string }, navigate: vi.fn() }))
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({}) }))
vi.mock('@/hooks/data/use-lineup', () => ({
  useLineup: () => ({
    lineup: [],
    player: (name: string) => (name === 'B' ? { to: `/players/${name}` } : undefined),
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useSearch: () => state.search,
  useNavigate: () => state.navigate,
  useParams: () => ({ team: 'cloud9' }),
}))
vi.mock('@/hooks/data/use-five', () => ({
  useFive: () => [{ name: 'B' }],
  mainOf: () => undefined,
}))
vi.mock('@/components/shared/pictures/champion-icon', () => ({ useSplash: () => undefined }))
vi.mock('@/components/shared/cards/hero', () => ({
  PictureTile: () => null,
  Hero: (x: { children?: ReactNode; said?: ReactNode; stats?: HeroStat[] }) => (
    <p>
      {x.said} {x.children}{' '}
      {(x.stats ?? []).map((s) => `${s.label} ${s.value} ${s.sample}`).join(' ')}
    </p>
  ),
}))
vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))
vi.mock('@/components/items/first-item-strip', () => ({ FirstItemStrip: () => null }))
vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))

import { gapsOf } from '@/components/items/items-answer'
import { ItemsBody } from '@/components/items/items-body'

const rate = (count: number) => ({ count, total: 40 })
const player = (name: string, first: number, two: number) => ({
  name,
  role: 'top',
  first_item_clock_s: 700,
  league_first_item_clock_s: 700,
  first_item_games: rate(40),
  first_item_by_12: rate(20),
  first_items: first ? [{ item: 'Eclipse', icon: 1, rate: rate(first) }] : [],
  boots: [],
  first_two: [
    {
      items: [
        { item: 'Trinity Force', icon: 2 },
        { item: 'Eclipse', icon: 1 },
      ],
      rate: rate(two),
    },
  ],
  runes: [],
  later: [],
})
const items = { players: [player('A', 0, 10), player('B', 20, 10)] } as unknown as ItemsOut
const text = () => document.body.textContent

beforeEach(() => {
  state.search = {}
  state.navigate.mockClear()
})

it('a click on an item puts it in the address', () => {
  render(<ItemsBody i={items} />)
  fireEvent.click(screen.getAllByRole('button', { name: 'Eclipse' })[0])
  expect(state.navigate.mock.calls[0][0].search).toEqual({ item: 'Eclipse' })
})

it('a picked item names its builders, the most often first, and is marked everywhere', () => {
  state.search = { item: 'Eclipse' }
  render(<ItemsBody i={items} />)
  expect(text()).toContain('B builds it first. A builds it in the first two.')
  expect(text()).toContain('B 50% 20/40 games A 25% 10/40 games')
  for (const b of screen.getAllByRole('button', { name: 'Eclipse' }))
    expect(b.getAttribute('aria-pressed')).toBe('true')
  expect(
    screen.getAllByRole('button', { name: 'Trinity Force' })[0].getAttribute('aria-pressed'),
  ).toBe('false')
})

it('says so when nobody builds the item in the window', () => {
  state.search = { item: 'Warmog' }
  render(<ItemsBody i={items} />)
  expect(text()).toContain('Nobody builds Warmog early in this window.')
})

it('puts the players of today before a wider gap of one who left', () => {
  const timed = (name: string, own: number) =>
    ({ ...player(name, 1, 1), first_item_clock_s: own }) as unknown as PlayerItems
  const gaps = gapsOf(
    [timed('Left', 600), timed('B', 690), timed('A', 720)],
    [{ name: 'B' }, { name: 'A' }],
  )
  expect(gaps.map((g) => [g.p.name, g.gap])).toEqual([
    ['A', 20],
    ['B', -10],
    ['Left', -100],
  ])
})

it('dims the other items for a picked boot or second item that somebody builds', () => {
  const boots = [{ item: 'Berserkers', icon: 3, rate: rate(30) }]
  const booted = { players: [{ ...player('A', 20, 10), boots }] } as unknown as ItemsOut
  const dimmed = (item: string) => {
    state.search = { item }
    const { unmount } = render(<ItemsBody i={booted} />)
    const other = screen.getAllByRole('button', { name: 'Eclipse' })[0].className
    unmount()
    return other.includes('opacity-35')
  }
  expect(dimmed('Berserkers')).toBe(true)
  expect(dimmed('Trinity Force')).toBe(true)
  expect(dimmed('Warmog')).toBe(false)
})
