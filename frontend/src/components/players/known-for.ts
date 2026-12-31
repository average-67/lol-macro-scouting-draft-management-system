import type { Player, Trait, TraitKey } from '@/api/generated'
import { isSmall, percentOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { fieldOf } from '@/lib/text/flags'

/** What the top and the bottom of a role is called, and what was ranked. */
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
const RANKS = 8 // a role with fewer players has no edge

/** Top or bottom three of the role: the only ranks the traits test covers. */
export const atEdge = (t: Trait) => t.ranked >= RANKS && (t.rank <= 3 || t.rank > t.ranked - 3)

/** A player in a few short labels, each with why. */
export function knownFor(p: Player) {
  const edges = (p.traits ?? []).flatMap((t) => {
    const words = EDGES[t.trait]
    const label = words && (t.rank <= 3 ? words.top : words.bottom)
    return label && atEdge(t) && !isSmall(t.played)
      ? [
          {
            label,
            why: `${words.what}, rank ${t.rank}/${fieldOf(t)} in the role, ${xOfN(t.played)}`,
          },
        ]
      : []
  })
  // the main champion has this as a number of its own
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
