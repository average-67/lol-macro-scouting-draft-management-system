import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { TeamList } from '@/components/teams/team-list'
import { teamTarget } from '@/lib/nav/nav'
import type { TeamOption } from '@/lib/teams/team-option'

type LinkProps = { params: { team: string }; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ params, children }: LinkProps) => <a href={params.team}>{children}</a>,
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/hooks/use-stagger', () => ({ useStagger: () => undefined }))
vi.mock('@/hooks/use-stuck', () => ({ useStuck: () => false }))
vi.mock('@/hooks/use-media', () => ({ useMedia: () => false }))

const team = (slug: string, group: string, region: string, country: string): TeamOption => ({
  slug,
  name: slug,
  tag: slug,
  sub: '10 games',
  group,
  games: 10,
  region,
  country,
})
const teams = [
  team('t1', 'LCK', 'Korea', 'kr'),
  team('t2', 'CBLOL', 'Brazil', 'br'),
  team('t3', 'LCK', 'Korea', 'kr'),
]

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', Observer)
Element.prototype.scrollIntoView = () => {}

it('a team that cannot be chosen is no link and says why', () => {
  const [first, ...rest] = teams
  render(
    <TeamList
      teams={[{ ...first, off: 'No games in this window' }, ...rest]}
      linkOf={(slug) => teamTarget(slug)}
    />,
  )
  expect(screen.getAllByRole('link')).toHaveLength(2)
  expect(screen.getByText('No games in this window').closest('a')).toBeNull()
})

describe('TeamList filters', () => {
  it('shows region, league and country as chips and narrows the list', () => {
    render(<TeamList teams={teams} linkOf={(slug) => teamTarget(slug)} />)
    expect(screen.getByRole('button', { name: /Edit region: Region: All regions/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Edit league: League: All leagues/ })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: /Edit country: Country: All countries/ }),
    ).toBeTruthy()
    expect(screen.getAllByRole('link', { name: /games/ })).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: /Edit region/ }))
    fireEvent.click(screen.getByRole('option', { name: /Americas/ }))
    expect(screen.getAllByRole('link', { name: /games/ })).toHaveLength(1)
  })
})
