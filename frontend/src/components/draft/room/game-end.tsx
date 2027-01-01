import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/data/use-series'
import { loserOf, poolColumns } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { ACTION, ActionBar } from './action-bar'
import type { Sides } from './series-setup'
import { tagOf } from './sides'

type EndProps = { s: Series; sides: Sides }

export function WhoWon({ s, sides }: EndProps) {
  const { winner } = s.games[s.shown]
  if (!s.live)
    return (
      <h2 className="text-kpi font-bold">
        Game {s.shown + 1}
        {winner && `: ${sides.name(winner)} won`}
      </h2>
    )
  return (
    <>
      <h2 className="text-kpi font-bold">Who won game {s.games.length}?</h2>
      <div className="grid w-full max-w-sm grid-cols-2 gap-3">
        {[sides.us, sides.them].map((slug) => (
          <button
            key={slug}
            type="button"
            aria-pressed={winner === slug}
            onClick={() => s.setCurrent({ winner: slug })}
            className={cn(
              'lift flex items-center justify-center gap-3 rounded-lg bg-white/8 p-3 text-left font-semibold',
              winner === slug && 'bg-accent-tint ring-2 ring-brand',
            )}
          >
            <TeamBadge slug={slug} tag={tagOf(sides, slug)} className="size-10" />
            {sides.name(slug)} won
          </button>
        ))}
      </div>
    </>
  )
}

export function EndBar({ s, sides }: EndProps) {
  const no = s.games.length
  if (!s.live)
    return (
      <ActionBar title="This game is over" note="Its picks are locked for the games after it.">
        <Button size="touch" onClick={() => s.view(no - 1)} className={ACTION}>
          Back to game {no}
        </Button>
      </ActionBar>
    )
  const { winner } = s.current
  const loser = loserOf(s.current)
  const wins = (slug: string) => s.games.filter((g) => g.winner === slug).length
  if (winner && loser && wins(winner) > s.bestOf / 2)
    return (
      <ActionBar
        title="Series over"
        strong
        note={`${sides.name(winner)} won ${wins(winner)} to ${wins(loser)}`}
      />
    )
  const next = poolColumns(s.games, s.bestOf, 0).at(no)
  return (
    <ActionBar
      title={loser ? `${tagOf(sides, loser)} picks first` : 'Choose who won'}
      strong={!!loser}
      note={loser && `Sides swap. ${next?.going.length} champions are locked.`}
    >
      {next && (
        <Button size="touch" disabled={!loser} onClick={s.nextGame} className={ACTION}>
          Start game {no + 1}
        </Button>
      )}
    </ActionBar>
  )
}
