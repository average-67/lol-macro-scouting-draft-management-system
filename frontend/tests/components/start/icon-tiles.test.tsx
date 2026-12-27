import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { IconTiles } from '@/components/start/icon-tiles'

const asked: unknown[] = []

vi.mock('@/components/shared/pick-icon', () => ({
  PickIcon: ({ name }: { name: string }) => <button aria-label={`Filter by ${name}`} />,
}))
vi.mock('@/hooks/use-history-games', () => ({
  useHistoryGames: (extra: unknown) => {
    asked.push(extra)
    return { key: 'k', load: async () => [] }
  },
}))

describe('IconTiles', () => {
  it('shows a pick icon, x/n and the league line per champion; greys under 8 games', () => {
    render(
      <IconTiles
        label="Picks"
        items={[
          {
            champion: 'Ahri',
            how: 'picked',
            share: { count: 12, total: 20 },
            league: { count: 100, total: 1000 },
          },
          { champion: 'Jax', how: 'banned_against', share: { count: 2, total: 5 } },
        ]}
      />,
    )
    expect(screen.getByLabelText('Filter by Ahri')).toBeTruthy()
    expect(screen.getByText('12 of 20')).toBeTruthy()
    const [ahri, jax] = screen.getAllByRole('listitem')
    expect(ahri.dataset.tip).toBe(
      'Ahri\nPicked in 60% (12 of 20 games)\n50 points more than the league (10%, 1000 games)',
    )
    expect(asked).toEqual([
      { champion: 'Ahri', how: 'picked' },
      { champion: 'Jax', how: 'banned_against' },
    ])
    expect(jax.dataset.tip).toBe('Jax\nBanned against them in 2 of 5 games, few games')
    expect(jax.className).toContain('text-muted-foreground')
  })
})
