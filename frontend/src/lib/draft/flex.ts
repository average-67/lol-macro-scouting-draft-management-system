import type { TeamChampion } from '@/api/generated'

export const FLEX_GAMES = 2

export function flexPicks(list: TeamChampion[]) {
  const played = list.filter((x) => x.role && x.picked.count >= FLEX_GAMES)
  return [...new Set(played.map((x) => x.champion))]
    .map((champion) => played.filter((x) => x.champion === champion))
    .filter((roles) => roles.length > 1)
}
