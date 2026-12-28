import type {
  ComfortLeft,
  ActionIn,
  Board,
  GameIn,
  PoolGame,
  Role,
  SeriesStatus,
  Share,
} from '@/api/generated'

export type Game = GameIn & { actions: ActionIn[] }
export type Roles = Record<string, Role>
export type BestOf = 1 | 3 | 5
export type Side = 'blue' | 'red'
export type PoolEffect = { open: number; after: number; later: number } | null

const STEPS = 20
const ORDER = 'ABABAB' + 'ABBAAB' + 'BABA' + 'BAAB'

export const KIND = (seq: number) => (seq <= 6 || (seq >= 13 && seq <= 16) ? 'ban' : 'pick')

export const ROLES: Record<Role, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

export const SEATS = Object.keys(ROLES) as Role[]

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

/** What a pick is called on stage: B1 is the first pick of blue. */
export const callOf = (g: Game, seq: number) => {
  const team = teamAt(g, seq)
  const before = Array.from({ length: seq }, (_, i) => i + 1).filter(
    (s) => KIND(s) === 'pick' && teamAt(g, s) === team,
  )
  return `${sideOf(g, team) === 'blue' ? 'B' : 'R'}${before.length}`
}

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

/** Takes back our last step, with the steps the other team answered it with. */
export function undoOurs(games: Game[], us: string) {
  let left = games
  let last: ActionIn | undefined
  do {
    last = left[left.length - 1].actions.at(-1)
    left = undo(left)
  } while (last && last.team !== us)
  return left
}

export const loserOf = (g: Game) => (g.winner ? (g.winner === g.blue ? g.red : g.blue) : undefined)

export function nextGame(games: Game[]) {
  const current = games[games.length - 1]
  const loser = loserOf(current)
  return loser ? [...games, newGame(current.red, current.blue, loser)] : games
}

/** Why a champion cannot be taken now, by its name. */
export function goneOf(games: Game[]) {
  const gone = new Map<string, string>()
  for (const c of games.slice(0, -1).flatMap(picksOf)) gone.set(c, 'Locked by Fearless')
  for (const a of games.at(-1)?.actions ?? [])
    if (a.champion)
      gone.set(a.champion, a.kind === 'pick' ? 'Picked this game' : 'Banned this game')
  return gone
}

/** The first wanted role that is still open, else any open one. */
export const openSeat = (taken: Pick<Set<Role>, 'has'>, wanted: (Role | null | undefined)[]) =>
  [...wanted, ...SEATS].find((r): r is Role => !!r && !taken.has(r))

/** The champion and step of each filled seat of a team; a pick takes the seat of its role, else the first one left. */
export function seatsOf(g: Game, team: string, gameNo: number, roles: Roles) {
  const seats = new Map<Role, { champion: string; seq: number }>()
  g.actions.forEach((a, i) => {
    if (a.kind !== 'pick' || a.team !== team || !a.champion) return
    const role = openSeat(seats, [roles[`${gameNo}|${a.champion}`]])
    if (role) seats.set(role, { champion: a.champion, seq: i + 1 })
  })
  return seats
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

/** "Game 2 of 3: A 1, B 0" or "Series over, A 2, B 0". */
export function seriesLine(state: SeriesStatus, name: (s: string) => string) {
  const score = Object.entries(state.wins)
    .map(([t, w]) => `${name(t)} ${w}`)
    .join(', ')
  return state.over
    ? `Series over, ${score}`
    : `Game ${state.game_number} of ${state.best_of}: ${score}`
}

export type PoolTable = {
  team: string
  players: { player: string; games: Record<number, Share> }[]
}

/** `pool_by_game` as one table per team (request order): a row per player, his open comfort picks by game number. */
export function poolTables(rows: PoolGame[]): PoolTable[] {
  const tables = new Map<string, Map<string, Record<number, Share>>>()
  for (const r of rows) {
    const players = tables.get(r.team) ?? new Map<string, Record<number, Share>>()
    players.set(r.player, { ...players.get(r.player), [r.game_number]: r.open })
    tables.set(r.team, players)
  }
  return [...tables].map(([team, players]) => ({
    team,
    players: [...players].map(([player, games]) => ({ player, games })),
  }))
}

/** The comfort picks a player can still take: not locked, banned or picked. */
export const openComfort = (c: ComfortLeft) =>
  c.champions.filter((champion) => !c.denied.includes(champion))
