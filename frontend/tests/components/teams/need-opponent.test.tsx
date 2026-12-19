import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NeedOpponent } from '@/components/teams/need-opponent'

const state = vi.hoisted(() => ({ navigate: vi.fn(), ask: vi.fn(), mine: 'g2' }))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/lib/teams/my-team', () => ({
  NOT_IN_DATA: 'none',
  rememberMyTeam: vi.fn(),
  useMyTeam: () => state.mine,
}))
vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => 'c9',
  usePageSearch: () => ({ window: 'all' }),
  useTeamList: () => ({
    options: [
      { slug: 'c9', name: 'C9', tag: 'C9', sub: '', group: 'x' },
      { slug: 'g2', name: 'G2', tag: 'G2', sub: '', group: 'x' },
    ],
  }),
}))
vi.mock('@/components/teams/team-dialog', () => ({
  YOURS: 'Which team are you?',
  useTeamDialog: () => ({ teams: [], ask: state.ask }),
}))

beforeEach(() => {
  state.navigate.mockClear()
  state.ask.mockClear()
})

describe('NeedOpponent', () => {
  it('fills the remembered team in, replacing the history entry', () => {
    state.mine = 'g2'
    render(<NeedOpponent what="Head to head compares two teams." />)
    expect(state.navigate).toHaveBeenCalledWith({
      to: '.',
      search: { window: 'all', vs: 'g2' },
      replace: true,
    })
  })

  it('fills nothing in when the remembered team is greyed', () => {
    state.mine = 'g2'
    render(<NeedOpponent what="x" off={(slug) => (slug === 'g2' ? 'No games' : undefined)} />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('fills nothing in when the remembered team is the scouted one', () => {
    state.mine = 'c9'
    render(<NeedOpponent what="x" />)
    expect(state.navigate).not.toHaveBeenCalled()
  })

  it('opens the team dialog with the question, without the scouted team', () => {
    state.mine = ''
    render(<NeedOpponent what="x" />)
    fireEvent.click(screen.getByRole('button', { name: /Which team are you\?/ }))
    expect(state.ask).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Which team are you?', exclude: 'c9' }),
    )
  })
})
