import { ChampionIcon } from '@/components/shared/champion-icon'
import type { PickTile } from '@/components/shared/pick-tiles'
import { Draft } from './draft'
import type { MatchGame, MatchParts } from './part'
import { Players } from './players'
import { Timeline } from './timeline'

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
})

export const RESULT = {
  mark: 'nexus',
  lead: 'Choose a game: the parts below show that one.',
  sub: 'Counted from the recorded result. This is history, not a forecast.',
} as const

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
    mark: 'sword',
    span: 12,
    lead: 'Who played which champion, and who played against it.',
    sub: 'From the picks of this game.',
    ofGame: true,
    Body: Players,
  },
  timeline: {
    mark: 'dragon',
    span: 12,
    lead: 'Who took the first herald, dragon and grubs.',
    sub: 'From the objective record of this game.',
    ofGame: true,
    Body: Timeline,
  },
}
