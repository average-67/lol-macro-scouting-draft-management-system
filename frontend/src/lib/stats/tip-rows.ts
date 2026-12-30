import type { FirstSide, LevelClock, Share, Trait } from '@/api/generated'
import { fieldOf } from '@/lib/text/flags'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { numberOf, wholePercent } from './shapes'
import type { TipRow } from './tip'
import { shareCard } from './tip-cards'

export function shareRow(name: string, share: Share, look?: string): TipRow {
  const { value, sample, few } = numberOf(share)
  return {
    name,
    look,
    value: share.total ? value : undefined,
    note: sample,
    few,
  }
}

export const clockRow = (
  name: string,
  seconds: LevelClock['clock_s'],
  league: LevelClock['league_clock_s'],
): TipRow => ({
  name,
  value: clock(seconds),
  note: league == null ? undefined : `league ${clock(league)}`,
})

export const rankRow = (t: Pick<Trait, 'rank' | 'ranked'>): TipRow => ({
  name: 'Rank in the role',
  value: `${t.rank}/${fieldOf(t)}`,
})

type Taken = Pick<FirstSide, 'took' | 'league' | 'clock_s' | 'league_clock_s'>

export function firstCard(title: string, { took, league, clock_s, league_clock_s }: Taken) {
  const card = shareCard(title, took, {
    sub: 'Games they took it first',
    league: league ? 100 * league.share : undefined,
    rows: clock_s === null ? [] : [clockRow('Usually at', clock_s, league_clock_s)],
  })
  if (!league) return card
  const count = unitCount(league.blue.total + league.red.total)
  return { ...card, league: { value: wholePercent(100 * league.share), count } }
}
