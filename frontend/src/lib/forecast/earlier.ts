import type { HistoryGame, HistorySeries } from '@/api/generated'
import { firstPicks } from '@/lib/draft/first-picks'
import type { DraftTurn } from '@/lib/draft/turns'

/** Their latest games before a step: enough to show a habit, few enough to be the same team. */
const LATEST = 20

const DID = { ban: ['had banned', 'bans'], pick: ['had picked', 'picks'] } as const

/** What their games before a step show for the champion it took, beside the one we named. `matches` is /history, newest first. */
export function earlier(
  matches: HistorySeries[],
  key: string,
  { game, step, taken, list }: Pick<DraftTurn, 'game' | 'step' | 'taken' | 'list'>,
  team: string,
): string | undefined {
  const at = matches.findIndex((m) => m.key === key)
  if (at < 0) return undefined
  const newestFirst = (games: HistoryGame[]) =>
    games.toSorted((a, b) => b.game_number - a.game_number)
  const before = [
    ...newestFirst(matches[at].games).filter((g) => g.game_number < game),
    ...matches.slice(at + 1).flatMap((m) => newestFirst(m.games)),
  ].slice(0, LATEST)
  if (!before.length) return undefined
  const [did, taking] = DID[step.kind]
  const count = (champion: string) => before.filter((g) => g[taking].includes(champion)).length
  const times = (champion: string) => `${count(champion)}/${before.length}`
  const [took] = taken
  const first = step.kind === 'pick' && firstPicks(matches, key).get(`${game}|${took}`)
  if (!first && !count(took)) return undefined
  const line = first
    ? `The first ${took} by ${first.player} for this team, after ${first.before} games`
    : `${team} ${did} ${took} in ${times(took)} games before this one`
  return list[0] && !taken.includes(list[0])
    ? `${line}; ${first ? `${team} ${did} ` : ''}${list[0]} in ${times(list[0])}.`
    : `${line}.`
}
