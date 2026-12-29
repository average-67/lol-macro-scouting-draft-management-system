import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CheckpointLine } from '@/components/viz/checkpoint-line'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { StepLine } from '@/components/viz/step-line'

describe('format', () => {
  it('prints x of n and greys under 8 games', () => {
    expect(xOfN({ count: 12, total: 20 })).toBe('12/20 games')
    expect(isSmall({ count: 0, total: 7 })).toBe(true)
    expect(isSmall({ count: 0, total: 8 })).toBe(false)
  })
})

describe('StepLine', () => {
  it('gives every point a focusable label with its sample', () => {
    render(
      <StepLine
        base={50}
        points={[
          { label: 'Start', value: 50 },
          { label: 'Bans', value: 54, sample: { count: 9, total: 12 } },
        ]}
      />,
    )
    expect(
      screen.getByLabelText('Win chance, Bans: 54%, 9/12 games').getAttribute('tabindex'),
    ).toBe('0')
    expect(screen.getByText('Bans: 9/12 games')).toBeTruthy()
  })
})

describe('CheckpointLine', () => {
  it('draws team and league with gold unit', () => {
    render(
      <CheckpointLine
        unit=" gold"
        team={[{ minute: 5, label: '', value: 120, sample: { count: 4, total: 6 } }]}
        league={[{ minute: 5, value: 20 }]}
      />,
    )
    expect(screen.getByLabelText('Team, 5 min: 120 gold, 4/6 games')).toBeTruthy()
    expect(screen.getByLabelText('League, 5 min: 20 gold')).toBeTruthy()
    expect(screen.getByText('5 min: 4/6 games').className).toContain('text-faint')
  })
})
