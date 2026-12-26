import type { Line } from '@/api/generated'
import { useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/share'
import { Block } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { usePick } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { pct } from '@/lib/stats/shapes'
import { BannedPick } from './banned-pick'

type Slugs = { team: string; opponent: string }

function LineList({ title, lines, owner }: { title: string; lines: Line[]; owner: string }) {
  const { pick } = usePick()
  return (
    <div className="min-w-0">
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      {lines.length === 0 ? (
        <p className="text-muted-foreground">Under 2 meetings in this window: no list.</p>
      ) : (
        <ul className="divide-y divide-border">
          {lines.map((l) => (
            <li
              key={l.champion}
              className={`py-2 first:pt-0 last:pb-0 ${pick === l.champion ? 'bg-accent-tint' : ''}`}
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
                <Share share={l.rate} compact unit="games" percent />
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

/** Protect and target: each team's most frequent bans against the other; a record, no Holds badge. */
export function LinesBlock({
  slugs,
  names,
  window,
  gone,
}: {
  slugs: Slugs
  names: Slugs
  window: string
  gone: string[]
}) {
  const q = useLines(slugs.team, {
    opponent: slugs.opponent,
    window,
    gone: gone.length ? gone : undefined,
  })
  const l = ok(q.data)
  return (
    <Block
      mark="ban"
      title="Which bans did they aim at each other?"
      sub="History only, not a forecast: meetings in this window, with the count against all other opponents beside it"
    >
      {q.isPending ? (
        <Skeleton role="status" className="h-24" aria-label="Loading" />
      ) : !l ? (
        <FailedNote res={q.data} />
      ) : (
        <div className="grid gap-6">
          <LineList
            title={`Protect: ${names.opponent} banned against ${names.team}`}
            lines={l.protect}
            owner={names.team}
          />
          <LineList
            title={`Target: ${names.team} banned against ${names.opponent}`}
            lines={l.target}
            owner={names.opponent}
          />
        </div>
      )}
    </Block>
  )
}
