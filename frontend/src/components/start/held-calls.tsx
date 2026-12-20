import type { Flag } from '@/api/generated'
import { useFlags } from '@/api/generated'
import { useAccuracyTable } from '@/hooks/use-accuracy'
import { ok } from '@/lib/query/api'
import { flagLabel, flagMeasure } from '@/lib/text/flags'
import { measureText, pct, xOfN } from '@/lib/stats/count'
import { counted } from '../accuracy/accuracy-model'
import type { AccuracyRow } from '@/api/generated'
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

const dot = 'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full'

/** "Beats the plain guess": ours and a plain guess on the same unseen tries, two dots on one track, each with x of n. */
function GuessDumbbell({ row }: { row: AccuracyRow }) {
  if (!counted(row)) return null
  const a = pct(row.ours)
  const b = pct(row.guess)
  return (
    <span className={`mt-1 grid gap-1 ${greyClass(row.ours)}`}>
      <span className="flex items-center gap-2 text-label text-muted-foreground">
        {row.better ? 'Beats the plain guess' : 'Does not beat the plain guess'}
      </span>
      <span className="relative block h-3 rounded-full bg-track">
        <span
          aria-hidden
          className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground"
          style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(a - b)}%` }}
        />
        <span aria-hidden className={`${dot} bg-chart-2`} style={{ left: `${b}%` }} />
        <span aria-hidden className={`${dot} bg-chart-1`} style={{ left: `${a}%` }} />
      </span>
      <span className="text-label tabular-nums text-muted-foreground">
        Ours {Math.round(a)}% ({xOfN(row.ours, 'tries')}), plain guess {Math.round(b)}% (
        {xOfN(row.guess, 'tries')})
      </span>
    </span>
  )
}

/** Only the calls whose test held up on unseen games; the rest stay on /accuracy. */
export function HeldCalls({ team, window }: { team: string; window: string }) {
  const flags = useFlags(team, { window })
  const table = useAccuracyTable().data
  const rowOf = (kind: string) => table?.rows.find((r) => r.kind === kind)
  const held = (ok(flags.data)?.flags ?? []).filter((f) => rowOf(f.kind)?.result === 'holds_up')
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
            {rowOf(f.kind) && (
              <span className="basis-full">
                <GuessDumbbell row={rowOf(f.kind)!} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </Block>
  )
}
