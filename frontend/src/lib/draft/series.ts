import type { ActionIn, Board, GameIn, Role } from '@/api/generated'

export type Game = GameIn & { actions: ActionIn[] }
export type Roles = Record<string, Role>
export type BestOf = 1 | 3 | 5
export type Side = 'blue' | 'red'
export type PoolEffect = { open: number; after: number; later: number } | null

export const STEPS = 20
const ORDER = 'ABABAB' + 'ABBAAB' + 'BABA' + 'BAAB'

export const KIND = (seq: number) => (seq <= 6 || (seq >= 13 && seq <= 16) ? 'ban' : 'pick')

export const ROLES: Record<Role, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

export const ERRORS: Record<string, string> = {
  invalid_draft_action: 'That step does not fit the draft order.',
  picked_earlier: 'Already picked in an earlier game: locked by Fearless.',
  banned_this_game: 'Already banned in this game.',
  wrong_turn: "It is not that team's turn.",
  too_many_actions: 'A draft has 20 steps.',
  invalid_winner: 'The winner must be one of the two teams.',
  series_over: 'The series is over.',
  game_incomplete: 'Finish the 20 steps of the game first.',
  champion_not_found: 'Unknown champion name.',
}

export const teamAt = (g: Game, seq: number) =>
  ORDER[seq - 1] === 'A' ? g.first_pick : g.first_pick === g.blue ? g.red : g.blue

export const sideOf = (g: Game, team: string): Side => (team === g.blue ? 'blue' : 'red')

export const isFinished = (g: Game) => g.actions.length === STEPS

export const picksOf = (g?: Game) =>
  (g?.actions ?? []).flatMap((a) => (a.kind === 'pick' && a.champion ? [a.champion] : []))

export const newGame = (blue: string, red: string, firstPick = blue): Game => ({
  blue,
  red,
  first_pick: firstPick,
  actions: [],
  winner: null,
})

export const newSeries = (us: string, them: string) => [newGame(us, them)]

export const patchCurrent = (games: Game[], patch: Partial<Game>) => [
  ...games.slice(0, -1),
  { ...games[games.length - 1], ...patch },
]

export const addAction = (games: Game[], action: ActionIn) =>
  patchCurrent(games, { actions: [...games[games.length - 1].actions, action] })

export function undo(games: Game[]) {
  const current = games[games.length - 1]
  if (current.actions.length > 0)
    return patchCurrent(games, { actions: current.actions.slice(0, -1) })
  if (games.length > 1) return [...games.slice(0, -2), { ...games[games.length - 2], winner: null }]
  return games
}

export const loserOf = (g: Game) => (g.winner ? (g.winner === g.blue ? g.red : g.blue) : undefined)

export function nextGame(games: Game[]) {
  const current = games[games.length - 1]
  const loser = loserOf(current)
  return loser ? [...games, newGame(current.red, current.blue, loser)] : games
}

export function goneOf(b?: Board) {
  const gone = new Map<string, string>()
  b?.state.locked.forEach((c) => gone.set(c, 'Locked by Fearless'))
  Object.values(b?.state.picked_now ?? {})
    .flat()
    .forEach((c) => gone.set(c, 'Picked this game'))
  b?.state.banned_now.forEach((c) => gone.set(c, 'Banned this game'))
  return gone
}

export function poolEffect(total: number, locked: number, games: Game[], bestOf: BestOf) {
  const later = bestOf - games.length
  const open = total - locked - picksOf(games[games.length - 1]).length
  return later > 0 && total ? { open, after: open - 1, later } : null
}

export function withLaneRoles(roles: Roles, b: Board | undefined, gameNo: number) {
  const shown: Roles = { ...roles }
  b?.lanes?.forEach((ln) =>
    Object.values(ln.champions).forEach((c) => (shown[`${gameNo}|${c}`] ??= ln.role)),
  )
  return shown
}

export function poolColumns(games: Game[], bestOf: number, total: number) {
  return Array.from({ length: Math.min(bestOf, 5) }, (_, i) => {
    const g = games[i] as Game | undefined
    const going = games.slice(0, i).filter(isFinished).flatMap(picksOf)
    return {
      n: i + 1,
      going,
      open: total - going.length,
      done: !!g && isFinished(g),
      reached: !!g,
      ready: !!g || (i > 0 && !!games[i - 1] && isFinished(games[i - 1])),
      g,
    }
  })
}
