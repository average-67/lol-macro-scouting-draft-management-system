import { StepKind, StepWho } from '@/api/generated'
import { earlyRows } from '@/components/objectives/early/early-rows'
import { FIRST } from '@/components/objectives/objective-data'
import { ReplayMark } from '@/components/history/replay-mark'
import { ChampionIcon, useSplash } from '@/components/shared/pictures/champion-icon'
import { ChampionName } from '@/components/shared/layout/names'
import type { PickTile } from '@/components/shared/cards/pick-tiles'
import { unitOf } from '@/lib/stats/shapes'
import { Draft } from './draft'
import type { GameLook, MatchGame, MatchPartProps, MatchParts } from './part'
import { GameMap } from './game-map'
import { Players } from './players'
import { Timeline } from './timeline'

const LIST = new Intl.ListFormat('en-GB')

export const tileOf = (g: MatchGame): PickTile => ({
  key: String(g.game_number),
  name: `Game ${g.game_number}`,
  image: (
    <span className="flex gap-0.5">
      {g.picks.map((c) => (
        <ChampionIcon key={c} name={c} size={20} />
      ))}
    </span>
  ),
  note: `${g.won ? 'Won' : 'Lost'}, ${g.side} side`,
  mark: g.detail && <ReplayMark />,
})

export const RESULT = {
  mark: 'nexus',
  choose: 'sword',
  lead: 'The score in games. The champion and the numbers are of the chosen game.',
  sub: 'Counted from the recorded result. This is history, not a forecast.',
} as const

type GameNamesProps = { games: MatchGame[] }

export const GameNames = ({ games }: GameNamesProps) =>
  `${unitOf(games.length, 'games')} ${LIST.format(games.map((g) => String(g.game_number)))}`

type GameLookProps = Omit<MatchPartProps, 'game'> & { game?: MatchGame }

export function useGameLook({ game, team }: GameLookProps): GameLook {
  const first = game?.steps.find(
    (x) => x.who === StepWho.team && x.kind === StepKind.pick,
  )?.champion
  const ground = useSplash(first ?? game?.picks[0])
  if (!game) return {}
  const taken = game.early.filter((e) => e.happened).map((e) => FIRST[e.first])
  return {
    ground,
    labels: first
      ? [
          <>
            <span className="text-muted-foreground">Picked first:</span>{' '}
            <ChampionName name={first} of={team} />
          </>,
        ]
      : [],
    stats: [
      {
        label: `Game ${game.game_number}`,
        value: (
          <span className={game.won ? 'text-positive' : 'text-negative'}>
            {game.won ? 'Won' : 'Lost'}
          </span>
        ),
        sample: `${game.side} side${game.first_pick ? ', first pick' : ''}`,
      },
      ...(game.early.length > 0
        ? [
            {
              label: 'First objectives',
              value: `${taken.length}/${game.early.length}`,
              sample: taken.length ? LIST.format(taken) : 'none of them',
              tip: { title: 'First objectives', rows: earlyRows(game.early) },
            },
          ]
        : []),
      ...(game.patch ? [{ label: 'Patch', value: game.patch }] : []),
    ],
  }
}

export const PARTS: MatchParts = {
  draft: {
    mark: 'ban',
    span: 12,
    lead: 'Bans and picks of both teams, numbered in the order they were taken.',
    sub: 'From the recorded draft of this game.',
    ofGame: true,
    Body: Draft,
  },
  players: {
    mark: 'crown',
    span: 12,
    lead: 'Who played which champion, with the final score of each player.',
    sub: 'Kills/deaths/assists. The bar is all damage dealt against the highest of the ten.',
    ofGame: true,
    Body: Players,
  },
  timeline: {
    mark: 'dragon',
    span: 12,
    lead: 'The gold lead by minute, with every objective on the same clock.',
    sub: 'Above the middle: the scouted team. A number on a mark: that many within a minute of each other.',
    ofGame: true,
    Body: Timeline,
  },
  map: {
    mark: 'camp',
    span: 12,
    lead: 'The whole game on the map. Press a mark on the time bar or a player.',
    sub: 'A skull is a kill, rubble is a broken building. An objective in a ring was just taken. A scuttle crab just taken is a larger diamond in the colour of the team that took it. A place every 15 seconds, rounded to a coarse grid; between two places the dot moves in a straight line. A control ward fades after 90 seconds: the data does not say when it was destroyed. Jungle camps other than the scuttle crab are not in the data.',
    ofGame: true,
    Body: GameMap,
  },
}
