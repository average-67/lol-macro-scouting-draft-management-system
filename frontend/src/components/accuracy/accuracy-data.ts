import type { AccuracyKind } from '@/api/generated'
import type { AccuracyRow } from '@/lib/stats/shapes'

export type CallRow = AccuracyRow

/** What a test counted, after its number. */
export const unitOf = (r: CallRow, on?: string) => on ?? r.sample_unit ?? 'tries'

export const shown = (r: AccuracyRow) => r.result !== 'too_few_games'

export const TABS = [
  { key: 'draft', mark: 'ban', label: 'Draft', to: '/teams/$team/draft' },
  { key: 'players', mark: 'level', label: 'Players', to: '/teams/$team/players' },
  { key: 'champions', mark: 'crown', label: 'Champions', to: '/teams/$team/champions' },
  { key: 'items', mark: 'potion', label: 'Items', to: '/teams/$team/items' },
  { key: 'economy', mark: 'gold', label: 'Economy', to: '/teams/$team/economy' },
  { key: 'objectives', mark: 'dragon', label: 'Objectives', to: '/teams/$team/objectives' },
  { key: 'maps', mark: 'ward', label: 'Vision and fights', to: '/teams/$team/maps' },
  { key: 'matchup', mark: 'sword', label: 'Head to head', to: '/teams/$team/matchup' },
] as const
type TabKey = (typeof TABS)[number]['key']

const TAB_OF: Partial<Record<AccuracyKind, TabKey>> = {
  player_pools: 'players',
  level_6: 'players',
  level_11: 'players',
  level_16: 'players',
  ultimates_per_game: 'players',
  champion_habits: 'champions',
  first_item_clock: 'items',
  first_item_by_12: 'items',
  gd15: 'economy',
  cs15: 'economy',
  dragon_share: 'objectives',
  outer_plates: 'objectives',
  vision: 'maps',
  wards_cleared: 'maps',
  control_wards: 'maps',
  maps_wards: 'maps',
  win_gate: 'matchup',
  win_estimate: 'matchup',
  ban_impact: 'matchup',
  proven_bans: 'matchup',
  head_to_head: 'matchup',
}

export const tabOfKind = (kind: AccuracyKind): TabKey =>
  TAB_OF[kind] ?? (kind.startsWith('trait_') ? 'players' : 'draft')

// a chance in percent is no call: it is neither right nor wrong
const CHANCES: AccuracyKind[] = ['win_estimate']
const isChance = (r: AccuracyRow) => CHANCES.includes(r.kind)

export function verdictOf(r: AccuracyRow): { text: string; good: boolean } {
  if (isChance(r)) return { text: 'A chance, not a call', good: false }
  if (r.better) return { text: 'Better than a guess', good: true }
  if (!r.ours || !r.guess) return { text: 'Not proven', good: false }
  const gap = r.ours.count / r.ours.total - r.guess.count / r.guess.total
  const text =
    gap < -0.03
      ? 'Worse than a guess'
      : gap > 0.03
        ? 'Not clearly better than a guess'
        : 'About the same as a guess'
  return { text, good: false }
}

/** The calls of a tab, the ones that beat the guess first. */
export const callsOf = (rows: AccuracyRow[]) =>
  rows.filter((r) => !isChance(r)).toSorted((a, b) => Number(b.better) - Number(a.better))

export const tally = (rows: AccuracyRow[]) => {
  const calls = callsOf(rows)
  return { good: calls.filter((r) => r.better).length, total: calls.length }
}
