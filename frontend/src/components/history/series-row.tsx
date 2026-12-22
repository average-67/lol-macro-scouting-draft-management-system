import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { HistoryGame, HistorySeries } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { TeamTag } from '@/components/teams/team-tag'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { useTeamList } from '@/hooks/use-teams'
import { shortDate } from '@/lib/text/history-text'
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

type SeriesRowProps = { s: HistorySeries; team: string }

export function SeriesRow({ s, team }: SeriesRowProps) {
  const [open, setOpen] = useState(false)
  const { name, options } = useTeamList()
  const [us, them] = [name(team), name(s.opponent)]
  const tagOf = (slug: string) => options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)
  const lost = s.score.total - s.score.count
  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <li className="border-t border-border bg-stripe first:border-t-0 even:bg-transparent">
        <CollapsibleTrigger className="row-live grid w-full grid-cols-[1rem_minmax(0,1fr)_auto_minmax(0,1fr)_1rem] items-center gap-x-2 gap-y-0.5 px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring sm:grid-cols-[5.5rem_minmax(0,1fr)_auto_minmax(0,1fr)_5.5rem] sm:gap-x-3">
          <span className="col-span-full font-label text-caption text-faint sm:col-span-1">
            {shortDate(s.date)}
          </span>
          <TeamTag
            tag={tagOf(team)}
            slug={team}
            name={us}
            current
            className="col-start-2 min-w-0 flex-row-reverse justify-self-end sm:col-start-auto"
          />
          <span className="font-label font-bold text-muted-foreground">
            <span className={cn(s.won && 'text-foreground')}>{s.score.count}</span> :{' '}
            <span className={cn(lost > s.score.count && 'text-foreground')}>{lost}</span>
          </span>
          <TeamTag
            tag={tagOf(s.opponent)}
            slug={s.opponent}
            name={them}
            className="min-w-0 text-muted-foreground"
          />
          <ChevronRight
            aria-hidden
            className={cn(
              'size-4 shrink-0 justify-self-end text-faint transition-transform',
              open && 'rotate-90',
            )}
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="px-3 pb-3">
          <ul className="divide-y divide-border">
            {s.games.map((g) => (
              <GameLine key={g.game_number} g={g} team={us} opponent={them} />
            ))}
          </ul>
        </CollapsibleContent>
      </li>
    </Collapsible>
  )
}
