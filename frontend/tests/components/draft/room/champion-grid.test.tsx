import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ChampionEntry } from '@/api/generated'
import { ChampionGrid } from '@/components/draft/room/champion-grid'

const champions = [
  { name: 'Aatrox', icon: 'Aatrox', roles: ['top'] },
  { name: 'Ahri', icon: 'Ahri', roles: ['mid'] },
  { name: 'Akali', icon: 'Akali', roles: ['mid', 'top'] },
  { name: "Kai'Sa", icon: 'Kaisa', roles: ['bot'] },
] as ChampionEntry[]
const onLock = vi.fn()

function Grid() {
  const [chosen, setChosen] = useState<string>()
  return (
    <ChampionGrid
      champions={champions}
      gone={new Map([['Ahri', 'Banned this game']])}
      chosen={chosen}
      onChoose={setChosen}
      onLock={onLock}
    />
  )
}
const names = () =>
  screen
    .getAllByRole('listitem')
    .map((li) => li.querySelector('button')!.getAttribute('aria-label'))
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

beforeEach(() => {
  onLock.mockClear()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  render(<Grid />)
})

it('the first click chooses, the second locks in', () => {
  fireEvent.click(button('Akali'))
  expect(button('Akali').getAttribute('aria-pressed')).toBe('true')
  expect(onLock).not.toHaveBeenCalled()
  fireEvent.click(button('Akali'))
  expect(onLock).toHaveBeenCalledWith('Akali')
})

it('a champion that is gone says why and cannot be taken', () => {
  expect(button('Ahri, banned this game').disabled).toBe(true)
})

it('finds by name, also without the apostrophe, and Enter twice takes the first', () => {
  const box = screen.getByRole('searchbox')
  fireEvent.change(box, { target: { value: 'kais' } })
  expect(names()).toEqual(["Kai'Sa"])
  fireEvent.keyDown(box, { key: 'Enter' })
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(onLock).toHaveBeenCalledWith("Kai'Sa")
})

it('a role shows who the league plays there', () => {
  fireEvent.click(button('Top'))
  expect(names()).toEqual(['Aatrox', 'Akali'])
  fireEvent.click(button('Top'))
  expect(names()).toHaveLength(4)
})

it('is one stop for the Tab key: the arrows move on, past what is gone', () => {
  expect(document.querySelectorAll('ul button[tabindex="0"]')).toHaveLength(1)
  button('Aatrox').focus()
  fireEvent.keyDown(button('Aatrox'), { key: 'ArrowRight' })
  expect(document.activeElement).toBe(button('Akali'))
})
