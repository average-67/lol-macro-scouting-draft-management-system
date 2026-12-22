import type { HistoryGame, HistorySeries } from '@/api/generated'
import { ChampionIcon, LoadingArt } from '@/components/shared/champion-icon'
import { useTeamList } from '@/hooks/use-teams'
import { cn } from '@/lib/utils'

type PicksProps = { names: string[]; label: string }

function Picks({ names, label }: PicksProps) {
  return (
    <span
      className="flex items-center gap-0.5"
      role="img"
      aria-label={`${label}: ${names.join(', ')}`}
    >
      {names.map((c) => (
        <ChampionIcon key={c} name={c} size={24} />
      ))}
    </span>
  )
}

type GameLineProps = { g: HistoryGame; team: string; opponent: string }

function GameLine({ g, team, opponent }: GameLineProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
      <span className="w-16 font-medium">Game {g.game_number}</span>
      <span className={cn('w-10 font-medium', g.won ? 'text-positive' : 'text-negative')}>
        {g.won ? 'Won' : 'Lost'}
      </span>
      <span className="w-28 text-caption text-faint">
        {g.side === 'blue' ? 'Blue' : 'Red'} side{g.first_pick && ', first pick'}
      </span>
      <Picks names={g.picks} label={`${team} picks`} />
      <span className="text-caption text-faint">against</span>
      <Picks names={g.their_picks} label={`${opponent} picks`} />
    </li>
  )
}

type SeriesDetailProps = { s: HistorySeries; team: string }

export function SeriesDetail({ s, team }: SeriesDetailProps) {
  const { name } = useTeamList()
  const [us, them] = [name(team), name(s.opponent)]
  return (
    <>
      <ul className="divide-y divide-border">
        {s.games.map((g) => (
          <GameLine key={g.game_number} g={g} team={us} opponent={them} />
        ))}
      </ul>
    </>
  )
}

type SeriesArtProps = { s: HistorySeries; className?: string }

/** The champion of their top lane in the latest game of the series. */
export const SeriesArt = ({ s, className }: SeriesArtProps) => {
  const pick = s.games.at(-1)?.picks[0]
  return pick ? <LoadingArt name={pick} className={className} /> : null
}
