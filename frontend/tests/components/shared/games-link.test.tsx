import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GamesLink } from '@/components/shared/games-link'

afterEach(cleanup)

describe('GamesLink', () => {
  it('opens the given list on click', () => {
    render(<GamesLink items={[{ id: 'a', label: 'Game A' }]}>12</GamesLink>)
    const b = screen.getByRole('button', { name: '12' })
    expect(b.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(b)
    expect(screen.getByText('Game A')).toBeTruthy()
    expect(b.getAttribute('aria-expanded')).toBe('true')
  })

  it('loads on first open and shows loading, then the list', async () => {
    render(<GamesLink load={async () => [{ id: 'b', label: 'Game B' }]}>5</GamesLink>)
    fireEvent.click(screen.getByRole('button', { name: '5' }))
    expect(screen.getByText('Loading')).toBeTruthy()
    expect(await screen.findByText('Game B')).toBeTruthy()
  })

  it('says so when the load fails', async () => {
    render(<GamesLink load={() => Promise.reject(new Error('x'))}>5</GamesLink>)
    fireEvent.click(screen.getByRole('button', { name: '5' }))
    expect(await screen.findByText('Could not load the list')).toBeTruthy()
  })

  it('says so when the list is empty', () => {
    render(<GamesLink items={[]}>0</GamesLink>)
    fireEvent.click(screen.getByRole('button', { name: '0' }))
    expect(screen.getByText('none in this window')).toBeTruthy()
  })
})
