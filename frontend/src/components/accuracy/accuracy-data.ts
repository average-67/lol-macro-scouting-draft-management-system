import type { AccuracyKind } from '@/api/generated'
import type { AccuracyRow } from '@/lib/stats/shapes'

export const isRateTest = (r: AccuracyRow) => !r.ours || !r.guess

export const shown = (r: AccuracyRow) => r.result !== 'too_few_games'

export const TABS = [
  { key: 'draft', label: 'Draft', to: '/teams/$team/draft' },
  { key: 'players', label: 'Players', to: '/teams/$team/players' },
  { key: 'champions', label: 'Champions', to: '/teams/$team/champions' },
  { key: 'items', label: 'Items', to: '/teams/$team/items' },
  { key: 'economy', label: 'Economy', to: '/teams/$team/economy' },
  { key: 'objectives', label: 'Objectives', to: '/teams/$team/objectives' },
  { key: 'maps', label: 'Vision and fights', to: '/teams/$team/maps' },
  { key: 'matchup', label: 'Head to head', to: '/teams/$team/matchup' },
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

export function verdictOf(r: AccuracyRow): { text: string; good: boolean } {
  if (r.better) return { text: 'Better than a guess', good: true }
  const gap = r.ours && r.guess ? r.ours.count / r.ours.total - r.guess.count / r.guess.total : 0
  const text =
    gap < -0.03
      ? 'Worse than a guess'
      : gap > 0.03
        ? 'Not clearly better than a guess'
        : 'About the same as a guess'
  return { text, good: false }
}

export const tally = (rows: AccuracyRow[]) => ({
  good: rows.filter((r) => r.better).length,
  total: rows.length,
})
