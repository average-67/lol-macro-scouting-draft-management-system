import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PlayerFlag } from '@/components/shared/player-flag'

vi.mock('@/hooks/use-player-places', () => ({
  usePlaces: () => ({
    source: 'test',
    fetched: '2026-12-18',
    players: { faker: { country: 'kr' }, ivan: { country: 'ru' } },
  }),
}))

describe('PlayerFlag', () => {
  it('shows the flag from the player places and hides it when the file fails to load', () => {
    render(<PlayerFlag handle=" Faker " />)
    const flag = screen.getByRole('img', { name: 'South Korea' })
    expect(flag.getAttribute('src')).toBe('/flags/kr.svg')
    fireEvent.error(flag)
    expect(screen.queryByRole('img')).toBeNull()
  })
  it('shows nothing for Russia', () => {
    const { container } = render(<PlayerFlag handle="ivan" />)
    expect(container.innerHTML).toBe('')
  })
})
