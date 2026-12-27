import type { Line } from '@/api/generated'
import { useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { HistoryPopover } from '@/components/shared/history-popover'
import { Holds } from '@/components/shared/holds'
import { gamesLine, tip } from '@/lib/stats/tip'
import { Share } from '@/components/shared/share'
import { Block } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { usePick } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { pct } from '@/lib/stats/shapes'
import { BannedPick } from './banned-pick'

type Slugs = { team: string; opponent: string }

type LineListProps = {
  lines: Line[]
  owner: string
  opponent: string
  how: 'banned' | 'banned_against'
}

function LineList({ lines, owner, opponent, how }: LineListProps) {
  const { pick } = usePick()
  return (
    <div className="min-w-0">
      {lines.length === 0 ? (
        <p className="text-muted-foreground">Under 2 meetings in this window: no list.</p>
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
                <BannedPick name={l.champion} />
                <span className="w-20 shrink-0 font-medium max-sm:flex-1">{l.champion}</span>
                <span
                  className="h-2 min-w-8 flex-1 rounded-full bg-track max-sm:hidden"
                  aria-hidden
                >
                  <span
                    className={`block h-full rounded-full bg-primary ${l.rate.total < 8 ? 'opacity-45' : ''}`}
                    style={{ width: `${pct(l.rate)}%` }}
                  />
                </span>
                <HistoryPopover
                  title={`Meetings with ${l.champion} banned`}
                  extra={{ opponent, champion: l.champion, how }}
                >
                  <Share share={l.rate} compact unit="games" percent />
                </HistoryPopover>
                <span className="w-28 text-right max-sm:w-auto text-muted-foreground">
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

type LinesBlockProps = { slugs: Slugs; names: Slugs; window: string; gone: string[] }

/** Protect and target, a card each: every team's most frequent bans against the other; a record, no Holds badge. */
export function LinesBlock({ slugs, names, window, gone }: LinesBlockProps) {
  const q = useLines(slugs.team, {
    opponent: slugs.opponent,
    window,
    gone: gone.length ? gone : undefined,
  })
  const l = ok(q.data)
  const sides = [
    { by: names.opponent, on: names.team, lines: l?.protect, how: 'banned_against' as const },
    { by: names.team, on: names.opponent, lines: l?.target, how: 'banned' as const },
  ]
  return sides.map(({ by, on, lines, how }) => (
    <Block
      key={how}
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
        <LineList lines={lines} owner={on} opponent={slugs.opponent} how={how} />
      )}
    </Block>
  ))
}
