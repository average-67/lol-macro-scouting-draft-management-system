import type { Player, Share, Trait, TraitKey } from '@/api/generated'
import { isSmall, percentOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { fieldOf } from '@/lib/text/flags'

const EDGES: Partial<Record<TraitKey, { top: string; bottom?: string; what: string }>> = {
  gold_diff_15: {
    top: 'Wins lane gold',
    bottom: 'Behind in lane gold',
    what: 'Gold lead at 15:00',
  },
  cs_diff_15: { top: 'Wins lane creeps', bottom: 'Behind in creeps', what: 'Creeps lead at 15:00' },
  xp_diff_15: { top: 'Levels ahead', bottom: 'Levels behind', what: 'Experience lead at 15:00' },
  cs_per_min_15: { top: 'Farms fast', bottom: 'Farms little', what: 'Creeps per minute' },
  damage_share: { top: 'Big share of damage', what: 'Share of team damage' },
  vision_per_min: { top: 'High vision score', bottom: 'Low vision score', what: 'Vision score' },
  wards_cleared_per_min: { top: 'Clears wards', what: 'Wards cleared' },
}
const RANKS = 8
const LEAD_DIGITS: Partial<Record<TraitKey, number>> = {
  gold_diff_15: 0,
  cs_diff_15: 1,
  xp_diff_15: 0,
}

const leadText = ({ trait, value }: Trait) =>
  `${value.toLocaleString('en-US', {
    maximumFractionDigits: LEAD_DIGITS[trait],
    signDisplay: 'exceptZero',
  })} at 15:00`

type Known = { label: string; why: string; value?: string; ahead?: Share }

export const atEdge = (t: Trait) => t.ranked >= RANKS && (t.rank <= 3 || t.rank > t.ranked - 3)

export function knownFor(p: Player): Known[] {
  const edges = (p.traits ?? []).flatMap((t) => {
    const words = EDGES[t.trait]
    const label = words && (t.rank <= 3 ? words.top : words.bottom)
    return label && atEdge(t) && !isSmall(t.played)
      ? [
          {
            label,
            ...(t.trait in LEAD_DIGITS && {
              value: leadText(t),
              ahead: { count: fieldOf(t) - t.rank, total: fieldOf(t) - 1 },
            }),
            why: `${words.what}, rank ${t.rank}/${fieldOf(t)} in the role, ${xOfN(t.played)}`,
          },
        ]
      : []
  })
  const taken = p.champions
    .slice(1)
    .flatMap((c) => (solid(c.open_picked) ? [{ ...c, open: c.open_picked }] : []))
    .filter((c) => percentOf(c.open) >= 50)
    .toSorted((a, b) => percentOf(b.open) - percentOf(a.open) || b.open.total - a.open.total)[0]
  return [
    ...(p.rookie ? [{ label: 'New to pro', why: 'Expect picks outside the shown pool.' }] : []),
    ...(isSmall(p.played) ? [{ label: 'Few games', why: 'Fewer than 8: no verdict.' }] : []),
    ...(taken
      ? [
          {
            label: `Takes ${taken.champion} when open`,
            why: `${percentText(taken.open)}, ${xOfN(taken.open)}`,
          },
        ]
      : []),
    ...edges,
  ]
}
