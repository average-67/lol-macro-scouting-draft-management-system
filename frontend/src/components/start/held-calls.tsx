import type { Flag } from '@/api/generated'
import { useFlags } from '@/api/generated'
import { useAccuracyTable } from '@/hooks/use-accuracy'
import { ok } from '@/lib/query/api'
import { flagLabel, flagMeasure } from '@/lib/text/flags'
import { measureText } from '@/lib/stats/count'
import { Holds } from '../shared/holds'
import { Share } from '../shared/count'
import { Block } from '../shared/layout'
import { greyClass } from '../viz/format'

function FlagValue({ f }: { f: Flag }) {
  const m = flagMeasure(f)
  const games = { count: f.count, total: f.total }
  if (!m) return f.league ? <CountLine f={f} /> : null
  return (
    <span className={greyClass(games)}>
      {measureText(m.value, m.unit, games, m.digits)}
      {m.league !== undefined && `, league ${m.league}`}
    </span>
  )
}

function CountLine({ f }: { f: Flag }) {
  return (
    <>
      <Share value={{ count: f.count, total: f.total }} />
      {f.league && (
        <span className="text-label text-muted-foreground">
          {' '}
          league <Share value={f.league} />
        </span>
      )}
    </>
  )
}

/** Only the calls whose test held up on unseen games; the rest stay on /accuracy. */
export function HeldCalls({ team, window }: { team: string; window: string }) {
  const flags = useFlags(team, { window })
  const table = useAccuracyTable().data
  const held = (ok(flags.data)?.flags ?? []).filter(
    (f) => table?.rows.find((r) => r.kind === f.kind)?.result === 'holds_up',
  )
  if (held.length === 0) return null
  return (
    <Block
      attn="held-calls"
      title="Calls that held up"
      sub="Each was tested on games it had not seen"
    >
      <ul className="divide-y divide-border">
        {held.map((f) => (
          <li
            key={`${f.kind}-${f.subject}`}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2"
          >
            <span className="min-w-0">
              <span className="font-medium">{flagLabel(f)}</span> <FlagValue f={f} />
            </span>
            <Holds kind={f.kind} />
          </li>
        ))}
      </ul>
    </Block>
  )
}
