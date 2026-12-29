import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { IconShares } from '@/components/shared/icon-shares'
import { championShare } from '@/components/start/champion-share'

vi.mock('@/components/shared/pick-icon', () => ({
  PickIcon: ({ name }: { name: string }) => <button aria-label={`Filter by ${name}`} />,
}))

describe('championShare', () => {
  it('shows a pick icon, x/n and the league line per champion; greys under 8 games', () => {
    render(
      <IconShares
        label="Picks"
        items={[
          championShare({
            champion: 'Ahri',
            share: { count: 12, total: 20 },
            league: { count: 100, total: 1000 },
            how: 'picked',
          }),
          championShare({ champion: 'Jax', share: { count: 2, total: 5 }, how: 'banned_against' }),
        ]}
      />,
    )
    expect(screen.getByLabelText('Filter by Ahri')).toBeTruthy()
    expect(screen.getByText('12/20')).toBeTruthy()
    const [ahri, jax] = screen.getAllByRole('listitem')
    expect(ahri.dataset.tip).toBe(
      'Ahri\nPicked in 60% (12/20 games)\n50 points more than the league (10%, 1,000 games)',
    )
    expect(jax.dataset.tip).toBe('Jax\nBanned against them in 2/5 games, few games')
    expect(jax.className).toContain('text-muted-foreground')
  })
})
