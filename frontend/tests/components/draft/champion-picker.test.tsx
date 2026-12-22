import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ChampionPicker } from '@/components/draft/champion-picker'

const names = ['Aatrox', 'Ahri', 'Akali']
vi.mock('@/api/generated', () => ({
  useChampions: () => ({ data: { status: 200, data: names.map((name) => ({ name })) } }),
}))

it('moves over a locked champion and names the marked one to screen readers', () => {
  const onChoose = vi.fn()
  render(<ChampionPicker gone={new Map([['Ahri', 'banned']])} kind="ban" onChoose={onChoose} />)
  const box = screen.getByRole('combobox')
  fireEvent.change(box, { target: { value: 'a' } })
  const marked = () => document.getElementById(box.getAttribute('aria-activedescendant')!)
  expect(marked()?.textContent).toContain('Aatrox')
  fireEvent.keyDown(box, { key: 'ArrowDown' })
  expect(marked()?.textContent).toContain('Akali')
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(onChoose).toHaveBeenCalledWith('Akali')
})
