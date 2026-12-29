import { Fragment } from 'react'
import type { Line } from '@/api/generated'
import { useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/names'
import { gamesLine } from '@/lib/stats/tip'
import { Share } from '@/components/shared/share'
import { BarList } from '@/components/shared/bars'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'

type Slugs = { team: string; opponent: string }

type LineListProps = {
  lines: Line[]
  of: string
  fill?: string
  chosen?: string
}

function LineList({ lines, of, fill, chosen }: LineListProps) {
  const links = useLinks(of)
  if (lines.length === 0) return <Note>Under 2 meetings in this window: no list.</Note>
  const gone = chosen && !lines.some((l) => l.champion === chosen)
  const list = (
    <BarList
      stacked
      unit="meetings"
      chosen={chosen}
      items={lines.map((l) => ({
        key: l.champion,
        label: l.champion,
        name: `${l.champion}, banned in their meetings`,
        icon: <ChampionIcon name={l.champion} banned />,
        link: links.champion(l.champion),
        share: l.rate,
        hint: [
          l.elsewhere && `Against everyone else: ${gamesLine(l.elsewhere)}`,
          l.instead.length > 0 && `Likeliest instead: ${l.instead.join(', ')}`,
        ]
          .filter(Boolean)
          .join('\n'),
        note: (
          <>
            Against everyone else{' '}
            {l.elsewhere ? <Share share={l.elsewhere} compact unit="games" percent /> : '—'}
          </>
        ),
        more: l.in_pool_of && <InPool line={l} of={of} />,
        fill,
      }))}
    />
  )
  if (!gone) return list
  return (
    <>
      <p role="status" className="mb-2 text-muted-foreground">
        No meeting of these teams with these filters has a ban on {chosen}.
      </p>
      {list}
    </>
  )
}

type InPoolProps = { line: Line; of: string }

const InPool = ({ line, of }: InPoolProps) => (
  <>
    <span className="relative z-2">
      In <PlayerName name={line.in_pool_of!} of={of} />
      &apos;s pool (<TeamName slug={of} />
      ).
      {line.instead.length > 0 && (
        <>
          {' '}
          Likeliest instead:{' '}
          {line.instead.map((c, i) => (
            <Fragment key={c}>
              {i > 0 && ', '}
              <ChampionName name={c} of={of} />
            </Fragment>
          ))}
          .{' '}
        </>
      )}
    </span>
    {line.instead.length > 0 && (
      <span className="relative z-1">
        <Holds kind="instead_in_list" />
      </span>
    )}
  </>
)

type LinesBlockProps = { slugs: Slugs; names: Slugs; window: string; gone: string[] }

/** Protect and target, a card each: every team's most frequent bans against the other; a record, no Holds badge. */
export function LinesBlock({ slugs, names, window, gone }: LinesBlockProps) {
  const q = useLines(slugs.team, {
    opponent: slugs.opponent,
    window,
    gone: gone.length ? gone : undefined,
  })
  const l = ok(q.data)
  const { chosen } = usePageSearch()
  const sides = [
    {
      by: names.opponent,
      on: names.team,
      of: slugs.team,
      lines: l?.protect,
      fill: 'bg-chart-2',
    },
    { by: names.team, on: names.opponent, of: slugs.opponent, lines: l?.target, chosen },
  ]
  return sides.map(({ by, on, ...list }) => (
    <Block
      key={by}
      mark="ban"
      title={`What does ${by} ban against ${on}?`}
      lead="Share of their meetings, then against everyone else."
      sub="History only, not a forecast."
      few="meetings"
    >
      {q.isPending ? (
        <Skeleton role="status" className="h-24" aria-label="Loading" />
      ) : !list.lines ? (
        <FailedNote res={q.data} />
      ) : (
        <LineList {...list} lines={list.lines} />
      )}
    </Block>
  ))
}
