import { type AccuracyKind, SampleUnit } from '@/api/generated'
import type { AccuracyRow } from '@/lib/stats/shapes'

export type CallRow = AccuracyRow

export const unitOf = (r: CallRow, on?: string) =>
  r.ours
    ? (on ?? 'tries')
    : r.sample_unit === SampleUnit.pairs
      ? "pairs of a player's events"
      : (r.sample_unit ?? '')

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
  first_item_clock: 'items',
  first_item_by_12: 'items',
  gd15: 'economy',
  cs15: 'economy',
  dragon_share: 'objectives',
  turret_share: 'objectives',
  first_takes: 'objectives',
  jungle_start: 'objectives',
  turrets: 'objectives',
  outer_plates: 'objectives',
  maps_kills: 'maps',
  maps_deaths: 'maps',
  match_history: 'matchup',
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

export function verdictOf(r: AccuracyRow): { text: string; good: boolean } {
  const gap = r.ours && r.guess ? r.ours.count / r.ours.total - r.guess.count / r.guess.total : null
  if (r.better) {
    const little = gap !== null && Math.abs(gap) < 0.03
    return { text: little ? 'A little better than a guess' : 'Better than a guess', good: true }
  }
  if (gap === null) return { text: 'Not proven', good: false }
  const text =
    gap < -0.03 ? 'Worse than a guess' : gap > 0.03 ? 'Better, but not proven' : 'Same as a guess'
  return { text, good: false }
}

export const callsOf = (rows: AccuracyRow[]) =>
  rows.toSorted((a, b) => Number(b.better) - Number(a.better))

export const usedAs = (rows: AccuracyRow[], use: AccuracyRow['use']) =>
  rows.filter((r) => r.use === use)

export const tally = (rows: AccuracyRow[]) => {
  const calls = callsOf(usedAs(rows, 'call'))
  return { good: calls.filter((r) => r.better).length, total: calls.length }
}
