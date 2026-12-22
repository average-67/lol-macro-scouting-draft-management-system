import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PlayerFlag } from '@/components/shared/player-flag'

vi.mock('@/hooks/use-place', () => ({
  usePlace: (handle: string) =>
    handle === 'Faker' ? { country: 'kr', region: 'South Korea' } : {},
}))

describe('PlayerFlag', () => {
  it('shows the flag from the player places and hides it when the file fails to load', () => {
    render(<PlayerFlag handle="Faker" />)
    const flag = screen.getByRole('img', { name: 'South Korea' })
    expect(flag.getAttribute('src')).toBe('/flags/kr.svg')
    fireEvent.error(flag)
    expect(flag.hidden).toBe(true)
  })
  it('shows nothing for a player without a place', () => {
    const { container } = render(<PlayerFlag handle="ivan" />)
    expect(container.innerHTML).toBe('')
  })
})
