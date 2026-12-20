import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PickChip } from '@/components/shared/pick-chip'
import { PickIcon } from '@/components/shared/pick-icon'

const state = vi.hoisted(() => ({ search: {} as Record<string, unknown>, navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  useSearch: () => state.search,
  useNavigate: () => state.navigate,
}))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))

afterEach(() => {
  cleanup()
  state.navigate.mockClear()
})

describe('PickIcon', () => {
  it('is a labelled toggle that reflects the pick', () => {
    state.search = { pick: 'Ahri' }
    render(
      <>
        <PickIcon kind="champion" name="Ahri" />
        <PickIcon kind="champion" name="Zed" />
      </>,
    )
    expect(
      screen.getByRole('button', { name: 'Filter by Ahri' }).getAttribute('aria-pressed'),
    ).toBe('true')
    const zed = screen.getByRole('button', { name: 'Filter by Zed' })
    expect(zed.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(zed)
    expect(state.navigate.mock.calls[0][0].search.pick).toBe('Zed')
  })
})

describe('PickChip', () => {
  it('renders only with a pick and clears it', () => {
    state.search = {}
    const { container } = render(<PickChip />)
    expect(container.textContent).toBe('')
    cleanup()
    state.search = { pick: 'Ahri', window: 'w' }
    render(<PickChip />)
    expect(screen.getByText('Ahri')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear Ahri filter' }))
    expect(state.navigate.mock.calls[0][0].search).toEqual({ window: 'w', pick: undefined })
  })
})
