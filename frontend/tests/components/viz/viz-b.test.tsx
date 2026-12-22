import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BoardRail, type BoardSlot } from '@/components/viz/board-rail'
import { CheckpointLine } from '@/components/viz/checkpoint-line'
import { clock } from '@/components/viz/format'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { PoolGrid } from '@/components/viz/pool-grid'
import { StepLine } from '@/components/viz/step-line'
import { TimelineStrip } from '@/components/viz/timeline-strip'
import { Waffle } from '@/components/viz/waffle'

describe('format, clock', () => {
  it('prints x of n and greys under 8 games', () => {
    expect(xOfN({ count: 12, total: 20 })).toBe('12 of 20 games')
    expect(isSmall({ count: 0, total: 7 })).toBe(true)
    expect(isSmall({ count: 0, total: 8 })).toBe(false)
    expect(clock(125)).toBe('2:05')
  })
})

describe('PoolGrid', () => {
  const rows = [
    {
      player: 'Faker',
      games: { count: 5, total: 6 },
      champions: [
        { name: 'Azir', icon: 'Azir' },
        { name: 'Orianna', icon: 'Orianna', gone: true },
      ],
    },
  ]
  it('shows images, the gone mark and the sample', () => {
    const { container } = render(<PoolGrid rows={rows} />)
    expect(container.querySelector('img')?.getAttribute('src')).toContain('/img/champion/Azir.png')
    expect(screen.getByText(/\(gone\)/)).toBeTruthy()
    expect(screen.getByText(/1 of 2 left · 5 of 6 games/)).toBeTruthy()
  })
})

describe('BoardRail', () => {
  const slots: BoardSlot[] = [
    { side: 'ours', kind: 'ban', champion: { name: 'Azir', icon: 'Azir' } },
    { side: 'theirs', kind: 'pick' },
  ]
  it('steps through the rail and labels the step with its sample', () => {
    const onStep = vi.fn()
    render(
      <BoardRail
        slots={slots}
        step={0}
        onStep={onStep}
        label="their ban"
        sample={{ count: 3, total: 5 }}
      />,
    )
    expect(screen.getByText(/Step 1 of 2: their ban/)).toBeTruthy()
    expect(screen.getByText('3 of 5 games')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Step 2' }))
    expect(onStep).toHaveBeenCalledWith(1)
    expect(screen.getByRole('button', { name: 'Step 1' }).getAttribute('aria-pressed')).toBe('true')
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
      screen.getByLabelText('Win chance, Bans: 54%, 9 of 12 games').getAttribute('tabindex'),
    ).toBe('0')
    expect(screen.getByText('Bans: 9 of 12 games')).toBeTruthy()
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
    expect(screen.getByLabelText('Team, 5 min: 120 gold, 4 of 6 games')).toBeTruthy()
    expect(screen.getByLabelText('League, 5 min: 20 gold')).toBeTruthy()
    expect(screen.getByText('5 min: 4 of 6 games').className).toContain('text-faint')
  })
})

describe('TimelineStrip', () => {
  it('lists marks in time order with x of n', () => {
    render(
      <TimelineStrip
        marks={[
          { label: 'Herald', seconds: 480, sample: { count: 10, total: 20 } },
          { label: 'Grubs', seconds: 330, sample: { count: 3, total: 4 } },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem').map((l) => l.textContent)
    expect(items[0]).toContain('Grubs')
    expect(items[0]).toContain('5:30')
    expect(items[1]).toContain('10 of 20 games')
    expect(screen.getByLabelText('Grubs: 5:30, 3 of 4 games')).toBeTruthy()
  })
})

describe('TimelineStrip axis', () => {
  it('ticks the round axis in seconds and dims small marks', () => {
    render(
      <TimelineStrip
        axis="round"
        unit="rounds"
        marks={[
          { label: 'Plant', seconds: 140, sample: { count: 2, total: 5 } },
          { label: 'Contact', seconds: 25, sample: { count: 30, total: 40 } },
        ]}
      />,
    )
    for (const t of ['0 s', '25 s', '50 s', '75 s', '100 s'])
      expect(screen.getByText(t)).toBeTruthy()
    const items = screen.getAllByRole('listitem').map((l) => l.textContent)
    expect(items[0]).toContain('Contact')
    expect(items[1]).toContain('2 of 5 rounds')
    expect(screen.getByLabelText('Plant: 2:20, 2 of 5 rounds').getAttribute('opacity')).toBe('0.4')
    expect(screen.getByLabelText('Plant: 2:20, 2 of 5 rounds').getAttribute('cx')).toBe('325')
  })

  it('keeps the game axis ticks by default', () => {
    render(<TimelineStrip marks={[]} />)
    expect(screen.getByText('15 min')).toBeTruthy()
  })
})

describe('Waffle', () => {
  const squares = (c: HTMLElement) => [
    c.querySelectorAll('[data-filled]').length,
    c.querySelectorAll('figure div > *').length,
  ]
  it('fills 12 of 20', () => {
    const { container } = render(<Waffle label="Won" share={{ count: 12, total: 20 }} />)
    expect(squares(container)).toEqual([12, 20])
  })
  it('greys under 8 games', () => {
    const { container } = render(<Waffle label="Won" share={{ count: 5, total: 7 }} />)
    expect(container.firstElementChild?.className).toContain('text-muted-foreground')
  })
  it('scales past the cap and keeps the true n', () => {
    const { container } = render(
      <Waffle label="Won" share={{ count: 300, total: 1000 }} unit="rounds" />,
    )
    expect(squares(container)).toEqual([30, 100])
    expect(screen.getByText(/300 of 1000 rounds/)).toBeTruthy()
    expect(screen.getByText(/each square about 10/)).toBeTruthy()
  })
  it('says none for a zero total', () => {
    const { container } = render(<Waffle label="Won" share={{ count: 0, total: 0 }} />)
    expect(squares(container)[1]).toBe(0)
    expect(screen.getByText(/none in this window/)).toBeTruthy()
  })
})
