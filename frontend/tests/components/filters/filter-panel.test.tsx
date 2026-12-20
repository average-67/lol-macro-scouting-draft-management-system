import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FilterPanel, type PanelProps } from '@/components/filters/filter-panel'

it('draws the Filters button first, before the window chips that load with it', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  let now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const props = (loaded: boolean): PanelProps => ({
    windows: loaded
      ? [
          { value: 'all', label: 'All games', kind: 'all', count: 40 },
          { value: '2026', label: 'Season 2026', kind: 'season', count: 20 },
        ]
      : [],
    window: 'all',
    defaultWindow: 'all',
    onWindow: vi.fn(),
    fields: [
      {
        key: 'side',
        label: 'Side',
        any: 'Both',
        choices: [{ value: 'attacker', label: 'Attack' }],
        values: [],
        onChange: vi.fn(),
      },
    ],
    unit: 'maps',
    onClear: vi.fn(),
    loading: !loaded,
  })
  const { rerender } = render(<FilterPanel {...props(false)} />)
  expect(screen.queryByRole('button', { name: 'Filters 0' })).toBeNull()
  now += 400
  rerender(<FilterPanel {...props(true)} />)
  const d = (el: HTMLElement | null) => Number(el?.style.getPropertyValue('--d'))
  const season = screen.getByText('Season: Any').closest<HTMLElement>('.dot-in')
  const filters = screen.getByRole('button', { name: 'Filters 0' })
  expect(d(filters)).toBeLessThan(d(season))
})

const games = (more: Partial<PanelProps>): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all', count: 40 },
    { value: 'cup-2026', label: 'Cup 2026', kind: 'event', count: 20 },
  ],
  window: 'all',
  defaultWindow: 'all',
  onWindow: vi.fn(),
  fields: [],
  unit: 'games',
  onClear: vi.fn(),
  ...more,
})

it('shows a greyed choice reason as text, not only for screen readers', () => {
  render(
    <FilterPanel
      {...games({
        fields: [
          {
            key: 'side',
            label: 'Side',
            any: 'Both',
            segmented: true,
            choices: [
              { value: 'blue', label: 'Blue' },
              { value: 'red', label: 'Red', off: 'No red side games in this window' },
            ],
            values: [],
            onChange: vi.fn(),
          },
        ],
      })}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  const reason = screen.getByText(/No red side games in this window/)
  expect(reason.closest('.sr-only')).toBeNull()
})

it('shows the quick windows with All games pressed at the default', () => {
  render(<FilterPanel {...games({ quick: true })} />)
  const quick = screen.getByRole('group', { name: 'Recent games' })
  expect(
    within(quick).getByRole('button', { name: 'All games' }).getAttribute('aria-pressed'),
  ).toBe('true')
  expect(within(quick).getAllByRole('button')).toHaveLength(1)
})

it('puts All games in the Filters popover, pressed on the all window, when there is no quick bar', () => {
  const onWindow = vi.fn()
  render(<FilterPanel {...games({ window: '2026', defaultWindow: '2026', onWindow })} />)
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  const all = screen.getByRole('button', { name: /^All games/ })
  expect(all.textContent).toContain('40 games')
  expect(all.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(all)
  expect(onWindow).toHaveBeenCalledWith('all')
})

it('keeps All games out of the Filters popover when the quick bar has it', () => {
  render(<FilterPanel {...games({ quick: true })} />)
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  expect(screen.getAllByRole('button', { name: /^All games/ })).toHaveLength(1)
})
