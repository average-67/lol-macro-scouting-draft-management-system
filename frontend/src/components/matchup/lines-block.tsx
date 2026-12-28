import type { Line } from '@/api/generated'
import { useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Holds } from '@/components/shared/holds'
import { gamesLine, tip } from '@/lib/stats/tip'
import { Share } from '@/components/shared/share'
import { Block, Note } from '@/components/shared/layout'
import { PickIcon } from '@/components/shared/pick-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { usePick } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { pct } from '@/lib/stats/shapes'

type Slugs = { team: string; opponent: string }

type LineListProps = { lines: Line[]; owner: string }

function LineList({ lines, owner }: LineListProps) {
  const { pick } = usePick()
  return (
    <div className="min-w-0">
      {lines.length === 0 ? (
        <Note>Under 2 meetings in this window: no list.</Note>
      ) : (
        <ul className="divide-y divide-border">
          {lines.map((l) => (
            <li
              key={l.champion}
              data-tip={tip(
                l.champion,
                `Banned in ${gamesLine(l.rate, 'meetings')}`,
                l.elsewhere && `Against everyone else: ${gamesLine(l.elsewhere)}`,
                l.instead.length > 0 && `Likeliest instead: ${l.instead.join(', ')}`,
              )}
              className={`row-live -mx-1.5 rounded-sm px-1.5 py-2 ${pick === l.champion ? 'bg-accent-tint' : ''}`}
            >
              <div className="flex flex-wrap items-center gap-x-2.5">
                <PickIcon kind="champion" name={l.champion} banned />
                <span className="w-20 shrink-0 font-medium @max-md:flex-1">{l.champion}</span>
                <span
                  className="h-2 min-w-8 flex-1 rounded-full bg-track @max-md:hidden"
                  aria-hidden
                >
                  <span
                    className={`block h-full rounded-full bg-primary ${l.rate.total < 8 ? 'opacity-45' : ''}`}
                    style={{ width: `${pct(l.rate)}%` }}
                  />
                </span>
                <Share share={l.rate} compact unit="games" percent />
                <span className="w-28 text-right @max-md:w-auto text-muted-foreground">
                  {l.elsewhere ? <Share share={l.elsewhere} compact unit="games" percent /> : '—'}
                </span>
              </div>
              {l.in_pool_of && (
                <p className="mt-0.5 pl-9 text-label text-muted-foreground">
                  In {l.in_pool_of}&apos;s pool ({owner}).
                  {l.instead.length > 0 && (
                    <>
                      {' '}
                      Likeliest instead: {l.instead.join(', ')}. <Holds kind="instead_in_list" />
                    </>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type LinesBlockProps = {
  slugs: Slugs
  names: Slugs
  window: string
  gone: string[]
  /** protect: what they ban against the team; target: what the team bans against them */
  side: 'protect' | 'target'
}

/** The most frequent bans of one team against the other: a record, no Holds badge. */
export function LinesBlock({ slugs, names, window, gone, side }: LinesBlockProps) {
  const q = useLines(slugs.team, {
    opponent: slugs.opponent,
    window,
    gone: gone.length ? gone : undefined,
  })
  const lines = ok(q.data)?.[side]
  const [by, on] = side === 'protect' ? [names.opponent, names.team] : [names.team, names.opponent]
  return (
    <Block
      mark="ban"
      title={`What does ${by} ban against ${on}?`}
      lead="Left: in their meetings. Right: against everyone else."
      sub="History only, not a forecast."
    >
      {q.isPending ? (
        <Skeleton role="status" className="h-24" aria-label="Loading" />
      ) : !lines ? (
        <FailedNote res={q.data} />
      ) : (
        <LineList lines={lines} owner={on} />
      )}
    </Block>
  )
}
