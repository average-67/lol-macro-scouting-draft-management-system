import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/use-series'
import { useTeamOption } from '@/hooks/use-teams'
import { loserOf } from '@/lib/draft/series'
import { cn } from '@/lib/utils'

type EndProps = { s: Series; name: (slug: string) => string }

const FRAME = 'my-auto grid min-h-72 content-center justify-items-center gap-4 py-8 text-center'

/** An earlier game of the series, opened again. */
export function Finished({ s, name }: EndProps) {
  const { winner } = s.games[s.shown]
  return (
    <div className={FRAME}>
      <h2 className="text-2xl font-bold">
        Game {s.shown + 1}
        {winner && `: ${name(winner)} won`}
      </h2>
      <p className="text-muted-foreground">Its picks are locked for the games after it.</p>
      <Button size="touch" onClick={() => s.view(s.games.length - 1)}>
        Back to game {s.games.length}
      </Button>
    </div>
  )
}

type WinnerProps = { slug: string; name: string; on: boolean; onPick: () => void }

function Winner({ slug, name, on, onPick }: WinnerProps) {
  const tag = useTeamOption(slug)?.tag ?? ''
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={cn(
        'row-live grid w-40 justify-items-center gap-2 rounded-lg bg-raised p-4 font-semibold',
        on && 'bg-accent-tint ring-2 ring-brand',
      )}
    >
      <TeamBadge slug={slug} tag={tag} className="size-14" />
      {name} won
    </button>
  )
}

/** All 20 steps are done: the winner decides who picks first in the next game. */
export function WhoWon({ s, teams, name }: EndProps & { teams: string[] }) {
  const { current } = s
  const { winner } = current
  const state = s.stale ? undefined : s.board?.state
  const loser = loserOf(current)
  return (
    <div className={FRAME}>
      <h2 className="text-2xl font-bold">Who won game {s.games.length}?</h2>
      <div className="flex flex-wrap justify-center gap-3">
        {teams.map((t) => (
          <Winner
            key={t}
            slug={t}
            name={name(t)}
            on={winner === t}
            onPick={() => s.setCurrent({ winner: t })}
          />
        ))}
      </div>
      {winner && loser && state?.over && (
        <p className="text-section font-semibold">
          Series over: {name(winner)} {state.wins[winner] ?? 0} to {state.wins[loser] ?? 0}.
        </p>
      )}
      {winner && loser && state && !state.over && (
        <>
          <p className="text-muted-foreground">
            Sides swap, and {name(loser)} picks first. {state.locked.length} champions are locked.
          </p>
          <Button size="touch" onClick={s.nextGame}>
            Start game {s.games.length + 1}
          </Button>
        </>
      )}
    </div>
  )
}
