import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ObjectivesOut } from '@/api/generated'
import { FirstHero, firstsOf } from '@/components/objectives/firsts'

vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)

afterEach(cleanup)

const s = (count: number, total: number) => ({ count, total })
const side = (count: number, total: number) => ({
  took: s(count, total),
  league: { share: 0.38, blue: s(40, 100), red: s(36, 100) },
  clock_s: null,
  league_clock_s: null,
})

it('under 8 games there is no comparison, and a comparable first comes before it', () => {
  const o = {
    first_turret: side(0, 4),
    first_takes: [{ first: 'dragon', ...side(8, 20) }],
  } as unknown as ObjectivesOut
  const [dragon, turret] = firstsOf(o)
  expect([dragon!.mark, turret!.mark]).toEqual(['dragon', 'turret'])
  render(<FirstHero f={turret!} />)
  expect(screen.getByText('Too few games to compare with the league.')).toBeTruthy()
  expect(document.body.textContent).toContain('league 38%')
  expect(screen.getByText('Too few games')).toBeTruthy()
  expect(screen.getByText('First turret')).toBeTruthy()
  expect(screen.queryByText('They take it')).toBeNull()
})
