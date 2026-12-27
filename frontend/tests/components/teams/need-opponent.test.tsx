import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NeedOpponent } from '@/components/teams/need-opponent'

const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  from: undefined as string | undefined,
  mine: 'g2' as string | undefined,
  team: 'c9',
}))

vi.mock('@tanstack/react-router', () => ({
  useMatch: () => ({ fullPath: '/teams/$team/report' }),
  useNavigate: (options?: { from?: string }) => {
    state.from = options?.from
    return state.navigate
  },
}))
vi.mock('@/hooks/use-media', () => ({ useMedia: () => false }))
vi.mock('@/api/generated', () => ({ useTeams: () => ({ data: undefined }) }))
vi.mock('@/hooks/use-stuck', () => ({ useStuck: () => false }))
vi.mock('@/lib/nav/carry', () => ({
  NOT_IN_DATA: 'none',
  rememberMyTeam: vi.fn(),
  useMyTeam: () => state.mine,
}))
vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => state.team,
  usePageSearch: () => ({ window: 'all' }),
  useTeamList: () => ({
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

  it('lists the other teams inline and sets the picked one as opponent', () => {
    state.mine = ''
    render(<NeedOpponent />)
    expect(screen.queryByRole('button', { name: /C9/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /G2/ }))
    expect(state.navigate).toHaveBeenCalledWith({ to: '.', search: { window: 'all', vs: 'g2' } })
  })

  it('keeps to its own page when another link was clicked just before', () => {
    render(<NeedOpponent />)
    expect(state.from).toBe('/teams/$team/report')
  })

  it('preselects Cloud9 as your team when none is remembered', () => {
    state.mine = undefined
    render(<NeedOpponent />)
    expect(state.navigate).toHaveBeenCalledWith({
      to: '.',
      search: { window: 'all', vs: 'cloud9' },
      replace: true,
    })
  })

  it('preselects nothing when scouting Cloud9', () => {
    state.mine = undefined
    state.team = 'cloud9'
    render(<NeedOpponent />)
    expect(state.navigate).not.toHaveBeenCalled()
  })
})
