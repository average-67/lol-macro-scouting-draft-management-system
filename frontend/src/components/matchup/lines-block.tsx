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
import { BannedPick } from './banned-pick'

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
        icon: <BannedPick name={l.champion} />,
        share: l.rate,
        hint: [
          l.elsewhere && `Against everyone else: ${gamesLine(l.elsewhere)}`,
          l.instead.length > 0 && `Likeliest instead: ${l.instead.join(', ')}`,
        ]
          .filter(Boolean)
          .join('\n'),
        note: <LineNote line={l} owner={owner} />,
      }))}
    />
  )
}

type LineNoteProps = { line: Line; owner: string }

const LineNote = ({ line, owner }: LineNoteProps) => (
  <>
    <span className="block">
      Against everyone else{' '}
      {line.elsewhere ? <Share share={line.elsewhere} compact unit="games" percent /> : '—'}
    </span>
    {line.in_pool_of && (
      <span className="block">
        In {line.in_pool_of}&apos;s pool ({owner}).
        {line.instead.length > 0 && (
          <>
            {' '}
            Likeliest instead: {line.instead.join(', ')}. <Holds kind="instead_in_list" />
          </>
        )}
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
  const sides = [
    { by: names.opponent, on: names.team, lines: l?.protect },
    { by: names.team, on: names.opponent, lines: l?.target },
  ]
  return sides.map(({ by, on, lines }) => (
    <Block
      key={by}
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
  ))
}
