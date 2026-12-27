import { Link } from '@tanstack/react-router'
import type { Flag } from '@/api/generated'
import { useFlags } from '@/api/generated'
import { useAccuracyTable } from '@/hooks/use-accuracy'
import { ok } from '@/lib/query/api'
import { xOfN } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { flagLabel, flagMeasure, heldFlags } from '@/lib/text/flags'
import { BarList } from '../shared/bars'
import { Block } from '../shared/layout'

/** A measure that sets the team, or one player, apart: the number, its games and the league's. */
function Measure({ flag }: { flag: Flag }) {
  const m = flagMeasure(flag)
  if (!m) return null
  const games = { count: flag.count, total: flag.total }
  const label = flagLabel({ kind: flag.kind, subject: null })
  return (
    <li
      data-tip={tip(
        `${flag.subject ? `${flag.subject}: ` : ''}${label}, ${m.value.toFixed(m.digits)} ${m.unit}`,
        m.league !== undefined &&
          gapLine(m.value, Number(m.league), (v) => `${v.toFixed(m.digits)} ${m.unit}`.trim()),
        xOfN(games),
      )}
      className="row-live -m-1.5 grid content-start gap-0.5 rounded-sm p-1.5"
    >
      <span className="font-label text-xl leading-7 font-bold">
        {m.value.toFixed(m.digits)}
        <span className="text-label font-medium text-muted-foreground"> {m.unit}</span>
      </span>
      <span className="font-medium">{flag.subject ? `${flag.subject}: ${label}` : label}</span>
      <span className="text-caption text-muted-foreground">
        {xOfN(games)}
        {m.league !== undefined && Number(m.league) !== 0 && `, league ${m.league}`}
      </span>
    </li>
  )
}

type HeldCallsProps = { team: string; window: string; cut?: boolean }

/** Only the calls whose test held up on unseen games, one per player; Players lists every one. */
export function HeldCalls({ team, window, cut }: HeldCallsProps) {
  const flags = useFlags(team, { window })
  const table = useAccuracyTable().data
  const held = heldFlags(ok(flags.data)?.flags, table?.rows)
  if (held.length === 0) return null
  const counted = held.filter((f) => !flagMeasure(f))
  const measured = held.filter((f) => flagMeasure(f))
  const latest = new Map(measured.map((f) => [f.subject ?? f.kind, f]))
  return (
    <Block
      mark="sword"
      title="Plan against these first"
      lead={`Where they differ from the league, and it kept coming back in later games.${cut ? ' Both sides, every game of a series.' : ''}`}
      sub="Only calls that beat a plain guess on later games. The line is the league."
    >
      {counted.length > 0 && (
        <BarList
          wide
          unit="games"
          items={counted.map((f) => ({
            key: flagLabel(f),
            label: flagLabel(f),
            share: { count: f.count, total: f.total },
            ref: f.league ?? undefined,
          }))}
        />
      )}
      {latest.size > 0 && (
        <ul className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4 px-1 md:grid-cols-3 xl:grid-cols-6">
          {[...latest].map(([key, f]) => (
            <Measure key={key} flag={f} />
          ))}
        </ul>
      )}
      {measured.length > latest.size && (
        <Link
          to="/teams/$team/players"
          params={{ team }}
          search={{ window }}
          className="mt-4 inline-block press rounded-md bg-raised px-3 py-1.5 text-label font-medium hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
          Every player&apos;s numbers
        </Link>
      )}
    </Block>
  )
}
