import { describe, expect, it } from 'vitest'
import { isSmall, GREY_UNDER, pct, xOfN } from '@/lib/stats/shapes'

const s = (count: number, total: number) => ({ count, total })

describe('format', () => {
  it('prints x of n and flags small samples', () => {
    expect(xOfN(s(12, 20))).toBe('12/20 games')
    expect(isSmall(s(1, GREY_UNDER - 1))).toBe(true)
    expect(isSmall(s(1, GREY_UNDER))).toBe(false)
    expect(pct(s(1, 0))).toBe(0)
  })
})
