import type { Line } from '@/api/generated'
import { useLines } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Holds } from '@/components/shared/holds'
import { gamesLine } from '@/lib/stats/tip'
import { Share } from '@/components/shared/share'
import { BarList } from '@/components/shared/bars'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { usePick } from '@/hooks/use-pick'
import { ok } from '@/lib/query/api'
import { PickIcon } from '@/components/shared/pick-icon'

type Slugs = { team: string; opponent: string }

type LineListProps = { lines: Line[]; owner: string }

function LineList({ lines, owner }: LineListProps) {
  const { pick } = usePick()
  if (lines.length === 0) return <Note>Under 2 meetings in this window: no list.</Note>
  return (
    <BarList
      stacked
      unit="meetings"
      hl={pick}
      items={lines.map((l) => ({
        key: l.champion,
        label: l.champion,
        name: `${l.champion}, banned in their meetings`,
        icon: <PickIcon kind="champion" name={l.champion} banned />,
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
        more: l.in_pool_of && <InPool line={l} owner={owner} />,
      }))}
    />
  )
}

type InPoolProps = { line: Line; owner: string }

const InPool = ({ line, owner }: InPoolProps) => (
  <>
    In {line.in_pool_of}&apos;s pool ({owner}).
    {line.instead.length > 0 && (
      <>
        {' '}
        Likeliest instead: {line.instead.join(', ')}. <Holds kind="instead_in_list" />
      </>
    )}
  </>
)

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
      lead="Share of their meetings, then against everyone else."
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
