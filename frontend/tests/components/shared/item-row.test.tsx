import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ItemRow } from '@/components/shared/item-icon'

vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({ item: (name: string) => ({ to: `/items/${name}` }) }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} aria-label={(rest as Record<string, string>)['aria-label']}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/use-pick', () => ({ usePick: () => ({}) }))

afterEach(cleanup)

const items = [{ item: 'Eclipse', icon: 1, rate: { count: 3, total: 9 } }]

it('a picture that cannot be picked opens Items', () => {
  render(<ItemRow label="First items" items={items} what="built" />)
  expect(screen.getByRole('link', { name: 'Eclipse' }).getAttribute('href')).toBe('/items/Eclipse')
})
