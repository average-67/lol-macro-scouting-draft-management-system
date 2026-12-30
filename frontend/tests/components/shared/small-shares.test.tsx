import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FearlessStrip } from '@/components/draft/draft-calls'
import { BarList, PairBars } from '@/components/shared/bars'
import { IconShares } from '@/components/shared/icon-shares'
import { championShare } from '@/components/start/champion-share'
import { Stat } from '@/components/shared/stat'
import { shareText } from '@/lib/stats/shapes'

vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)

it('writes a percent for fewer than 8 games, with the count in the tooltip', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  const one = { count: 1, total: 1 }
  const { container } = render(
    <>
      <Stat label="Won" share={one} league={one} />
      <BarList unit="games" items={[{ key: 'a', label: 'A', share: one, ref: one }]} />
      <PairBars
        names={['Us', 'Them']}
        unit="games"
        items={[{ key: 'a', label: 'A', a: one, b: one }]}
      />
      <IconShares
        label="i"
        items={[championShare({ champion: 'Jax', share: one, league: one, how: 'picked' })]}
      />
      <FearlessStrip rows={[{ champion: 'Jax', team: [one], league: [one] } as never]} />
    </>,
  )
  const tips = [...container.querySelectorAll<HTMLElement>('[data-tip]')].map((e) => e.dataset.tip)
  expect(tips.length).toBeGreaterThan(0)
  expect(container.textContent).toContain('100%')
  expect(tips.join()).toContain('1/1 game')
  expect(shareText(one)).toBe('100% (1/1 game)')
})
