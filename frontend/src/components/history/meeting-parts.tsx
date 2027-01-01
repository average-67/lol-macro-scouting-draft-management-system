import { type HistorySeries, StepKind, StepWho } from '@/api/generated'
import { FILL } from '@/components/draft/room/sides'
import { ChampionIcon, WideArt } from '@/components/shared/pictures/champion-icon'
import type { GameCard } from './meeting-card'

const firstPick = ({ games: [game] }: HistorySeries) =>
  game?.steps.find((s) => s.who === StepWho.team && s.kind === StepKind.pick)?.champion ??
  game?.picks[0]

export function meetingArt(s: HistorySeries) {
  const name = firstPick(s)
  return name && <WideArt name={name} />
}

export const gameCard: GameCard = (g) => ({
  title: `Game ${g.game_number}`,
  sub: g.won ? 'Won' : 'Lost',
  rows: [
    {
      name: g.side === 'blue' ? 'Blue side' : 'Red side',
      look: FILL[g.side],
      value: g.first_pick ? 'First pick' : undefined,
    },
  ],
  strips: [
    {
      name: 'Their picks',
      icons: g.picks.map((c) => ({ name: c, icon: <ChampionIcon name={c} bare /> })),
    },
  ],
})
