import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AssistGrid } from '@/components/players/assist-grid'

it('reads the row as the killer and the column as the helper', () => {
  const pairs = [{ killer: 'Loki', assister: 'Blaber', kills: { count: 64, total: 100 } }]
  render(<AssistGrid players={['Blaber', 'Loki']} pairs={pairs} open="Loki" />)
  const row = screen.getByRole('row', { name: /^Loki/ })
  expect(row.getAttribute('aria-current')).toBe('true')
  expect(row.querySelectorAll('td')[0].textContent).toContain('64%')
  expect(row.innerHTML).toContain('64/100 kills')
  expect(screen.getByRole('row', { name: /^Blaber/ }).textContent).toBe('Blaber·0%')
})
