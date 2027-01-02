import { fireEvent, render, screen, within } from '@testing-library/react'
import type { MouseEvent, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NeedOpponent } from '@/components/teams/need-opponent'

const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  cameBack: false,
  remember: vi.fn(),
  from: undefined as string | undefined,
  mine: 'g2' as string | undefined,
  team: 'c9',
}))

vi.mock('@/lib/app/kept/kept', () => ({
  keep: () => undefined,
  keptHere: (name: string) => (name === 'opponent list' ? state.cameBack : undefined),
}))
vi.mock('@/lib/nav/carry', () => ({
  rememberMyTeam: state.remember,
  useMyTeam: () => state.mine,
}))

type LinkProps = {
  from: string
  search: { vs: string }
  onClick: (e: MouseEvent) => void
  children: ReactNode
}

vi.mock('@tanstack/react-router', () => ({
  Link: ({ from, search, onClick, children }: LinkProps) => (
    <a
      href={`${from}?vs=${search.vs}`}
      onClick={(e) => {
        e.preventDefault()
        onClick(e)
      }}
    >
      {children}
    </a>
  ),
  useMatch: () => ({ fullPath: '/teams/$team/report' }),
  useNavigate: (options?: { from?: string }) => {
    state.from = options?.from
    return state.navigate
  },
}))
vi.mock('@/hooks/screen/use-media', () => ({ useMedia: () => false }))
vi.mock('@/api/generated', () => ({ useTeams: () => ({ data: undefined }) }))
vi.mock('@/hooks/screen/use-stuck', () => ({ useStuck: () => false }))
vi.mock('@/hooks/data/use-likely', () => ({ useLikely: () => [] }))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamOption: () => undefined,
  useRouteTeam: () => state.team,
  usePageSearch: () => ({ window: 'all' }),
  useTeamList: () => ({
    name: (slug: string) => slug,
    list: [],
    options: [
      { slug: 'c9', name: 'C9', tag: 'C9', sub: '', group: 'x' },
      { slug: 'g2', name: 'G2', tag: 'G2', sub: '', group: 'x' },
      { slug: 'cloud9', name: 'Cloud9', tag: 'C9', sub: '', group: 'x' },
    ],
  }),
}))
beforeEach(() => {
  state.navigate.mockClear()
  state.cameBack = false
  state.mine = 'g2'
  state.team = 'c9'
})

describe('NeedOpponent', () => {
  it('fills the remembered team in, replacing the history entry', () => {
    state.mine = 'g2'
    render(<NeedOpponent />)
    expect(state.navigate).toHaveBeenCalledWith({
      to: '.',
      search: { window: 'all', vs: 'g2' },
      replace: true,
    })
  })

  it('fills nothing in when the remembered team is greyed', () => {
    state.mine = 'g2'
    render(<NeedOpponent off={(slug) => (slug === 'g2' ? 'No games' : undefined)} />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('waits for the filters before filling the remembered team in', () => {
    const { rerender } = render(<NeedOpponent verified={false} />)
    expect(state.navigate).not.toHaveBeenCalled()
    rerender(<NeedOpponent verified off={() => undefined} />)
    expect(state.navigate).toHaveBeenCalledTimes(1)
  })

  it('fills nothing in when the remembered team is the scouted one', () => {
    state.mine = 'c9'
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('lists the other teams as links to this page and remembers the picked one', () => {
    state.mine = ''
    render(<NeedOpponent />)
    expect(screen.queryByRole('link', { name: /C9/ })).toBeNull()
    const link = screen.getByRole('link', { name: /G2/ })
    expect(link.getAttribute('href')).toBe('/teams/$team/report?vs=g2')
    fireEvent.click(link)
    expect(state.remember).toHaveBeenCalledWith('g2')
  })

  it('shows the list to someone who once said their opponent is not in the data', () => {
    state.mine = 'none'
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
    const teams = within(screen.getByRole('region', { name: 'Choose the other team' }))
    expect(teams.getAllByRole('link')).toHaveLength(2)
  })

  it('keeps to its own page when another link was clicked just before', () => {
    render(<NeedOpponent />)
    expect(state.from).toBe('/teams/$team/report')
  })

  it('preselects nobody when no team is remembered', () => {
    state.mine = undefined
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('preselects nothing when scouting Cloud9', () => {
    state.mine = undefined
    state.team = 'cloud9'
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('stays a list to pick from when Back returns to it', () => {
    state.cameBack = true
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })
})
