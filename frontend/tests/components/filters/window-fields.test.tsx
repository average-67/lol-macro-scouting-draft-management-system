import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PanelProps } from '@/components/filters/filter-panel'
import { WindowChips } from '@/components/filters/window-fields'
import { windowFields, windowParts } from '@/components/filters/window-parts'
import { Options } from '@/components/filters/select'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

const props = (more: Partial<PanelProps>): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all', count: 40 },
    {
      value: 'cup-2026',
      label: 'Cup 2026',
      kind: 'event',
      count: 10,
      off: 'No games for this team on Bind in Cup 2026',
    },
  ],
  window: 'all',
  onWindow: vi.fn(),
  fields: [],
  unit: 'maps',
  onClear: vi.fn(),
  ...more,
})

const chips = (p: PanelProps) =>
  render(
    <ul>
      <WindowChips p={p} />
    </ul>,
  )

it('keeps the reason an event window already carries when the panel has none of its own', () => {
  const recent = windowFields(props({})).find((f) => f.key === 'window-event')!
  render(<Options f={recent} done={() => {}} />)
  const option = screen.getByRole('option', { name: /^Cup 2026/ })
  expect(option.getAttribute('aria-disabled')).toBe('true')
  expect(option.textContent).toContain('No games for this team on Bind in Cup 2026')
})

const seasonPage = (window: string) =>
  props({
    windows: [
      { value: 'all', label: 'All games', kind: 'all', count: 40 },
      {
        value: '2026',
        label: 'Season 2026',
        kind: 'season',
        count: 20,
        also: ['2026~patches-12.02-13.00'],
      },
      {
        value: 'patches-12.08-13.00',
        label: 'Patches 12.08–13.00',
        kind: 'meta',
        count: 10,
        also: ['2026~patches-12.08-13.00'],
      },
      { value: 'cup-2026', label: 'Cup 2026', kind: 'event', count: 10 },
    ],
    patches: [
      { value: '12.08', label: '12.08' },
      { value: '13.00', label: '13.00' },
    ],
    window,
    defaultWindow: 'patches-12.08-13.00',
  })

it('offers no reset while every window chip is at the page default', () => {
  chips(seasonPage('patches-12.08-13.00'))
  expect(screen.getByRole('button', { name: /^Edit patch: Patch: 12\.08–13\.00/ })).toBeTruthy()
  expect(screen.queryAllByRole('button', { name: /^Reset/ })).toHaveLength(0)
})

it('keeps event out of the chips and in the filters panel', () => {
  const p = seasonPage('patches-12.08-13.00')
  chips(p)
  expect(screen.queryByRole('button', { name: /^Edit event:/ })).toBeNull()
  expect(windowFields(p).map((f) => f.label)).toEqual(['Event'])
})

it('resets one chip to its default and keeps the others when the result is served', () => {
  const p = seasonPage('2026')
  chips(p)
  fireEvent.click(screen.getByRole('button', { name: 'Reset season' }))
  expect(p.onWindow).toHaveBeenLastCalledWith('all')
  fireEvent.click(screen.getByRole('button', { name: 'Reset patch' }))
  expect(p.onWindow).toHaveBeenLastCalledWith('2026~patches-12.08-13.00')
})

it('offers only the patch ranges the API lists', () => {
  const p = {
    ...seasonPage('all'),
    patches: [
      { value: '12.02', label: '12.02' },
      { value: '12.08', label: '12.08' },
      { value: '13.00', label: '13.00' },
    ],
    ranges: ['patches-12.08-13.00'],
  }
  const w = windowParts(p)
  expect(w.serves('patches-12.08-13.00')).toBe(true)
  expect(w.serves('patches-12.02-13.00')).toBe(false)
})
