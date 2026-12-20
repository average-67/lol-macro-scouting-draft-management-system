import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GamesPopover } from '@/components/shared/games-popover'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const games = [{ id: 'g1:1', label: '2026-03-05 vs lyon, game 1, won' }]

describe('GamesPopover', () => {
  it('opens on focus, names the dialog and shows labels only', () => {
    render(
      <GamesPopover items={games} title="Games behind 12 of 20">
        12 of 20 games
      </GamesPopover>,
    )
    fireEvent.focus(screen.getByRole('button', { name: '12 of 20 games' }))
    const d = screen.getByRole('dialog', { name: 'Games behind 12 of 20' })
    expect(d.textContent).toBe('2026-03-05 vs lyon, game 1, won')
    expect(d.textContent).not.toContain('g1:1')
  })

  it('closes on Escape', () => {
    render(<GamesPopover items={games}>5</GamesPopover>)
    fireEvent.click(screen.getByRole('button', { name: '5' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens after the mouse rests 300 ms', () => {
    vi.useFakeTimers()
    render(<GamesPopover items={games}>5</GamesPopover>)
    fireEvent.pointerEnter(screen.getByRole('button', { name: '5' }), { pointerType: 'mouse' })
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => vi.advanceTimersByTime(300))
    expect(screen.queryByRole('dialog')).not.toBeNull()
  })

  it('loads once, on first open', async () => {
    const load = vi.fn(async () => games)
    render(<GamesPopover load={load}>5</GamesPopover>)
    const b = screen.getByRole('button', { name: '5' })
    expect(load).not.toHaveBeenCalled()
    fireEvent.click(b)
    expect(screen.getByText('Loading')).toBeTruthy()
    expect(await screen.findByText(games[0].label)).toBeTruthy()
    fireEvent.click(b)
    fireEvent.click(b)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('says so when the load fails or the list is empty', async () => {
    render(<GamesPopover load={() => Promise.reject(new Error('x'))}>5</GamesPopover>)
    fireEvent.click(screen.getByRole('button', { name: '5' }))
    expect(await screen.findByText('Could not load the list')).toBeTruthy()
    cleanup()
    render(<GamesPopover items={[]}>0</GamesPopover>)
    fireEvent.click(screen.getByRole('button', { name: '0' }))
    expect(screen.getByText('none in this window')).toBeTruthy()
  })

  it('caps the rows and says how many more', () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ id: `${i}`, label: `Game ${i}` }))
    render(
      <GamesPopover items={many} max={2}>
        5
      </GamesPopover>,
    )
    fireEvent.click(screen.getByRole('button', { name: '5' }))
    expect(screen.getByText('and 3 more')).toBeTruthy()
    expect(screen.queryByText('Game 4')).toBeNull()
  })
})
