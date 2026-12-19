import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rate } from '@/api/generated'
import { RateText } from '@/components/shared/rate'

const rate = (x: number, n: number, unit = 'games') =>
  ({ x, n, unit, low: null, high: null, thin: n < 8 }) as Rate

describe('RateText', () => {
  it('says an empty rate has none in this window, never "to publish"', () => {
    const { container } = render(<RateText rate={rate(0, 0)} />)
    expect(container.textContent).toBe('none in this window')
    expect(container.textContent).not.toMatch(/publish/)
  })

  it('keeps x/n with the unit spelled out', () => {
    expect(render(<RateText rate={rate(3, 10)} />).container.textContent).toBe('30% 3/10 games')
    expect(render(<RateText rate={rate(3, 10, 'teamgames')} />).container.textContent).toBe(
      '30% 3/10 team games',
    )
  })

  it('keeps x/n when compact', () => {
    expect(render(<RateText rate={rate(3, 10)} compact />).container.textContent).toBe('30% 3/10')
  })
})
