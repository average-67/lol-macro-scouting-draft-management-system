import type { AccuracyRow } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/count'
import { greyClass, pct } from '@/lib/stats/count'
import { RESULT_WORD } from '@/lib/text/verdict'
import { CLAIMS, HISTORY } from './accuracy-copy'

type Counted = AccuracyRow & {
  ours: NonNullable<AccuracyRow['ours']>
  guess: NonNullable<AccuracyRow['guess']>
}

const counted = (r: AccuracyRow): r is Counted => !!r.ours && !!r.guess

const bar = (value: number, cls: string) => (
  <span className="relative block h-2 rounded-full bg-track">
    <span
      className={`bar-fill absolute inset-y-0 left-0 block rounded-full ${cls}`}
      style={{ width: `${value}%` }}
    />
  </span>
)

type RowsProps = { rows: AccuracyRow[] }

/** Calls that held up: ours against a plain guess on the same tries, each with x of n. */
export function HeldBlock({ rows }: RowsProps) {
  return (
    <Block
      title="Holds up"
      sub="Each call was checked on games its rule never saw, next to a plain guess on the same tries."
    >
      {rows.length === 0 ? (
        <p className="text-muted-foreground">No call has held up yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.kind} id={r.kind} className="py-2 first:pt-0 last:pb-0">
              <span className="font-medium">{CLAIMS[r.kind]}</span>
              {counted(r) && (
                <span
                  className={`mt-1 grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 gap-y-1 text-label ${greyClass(r.ours)}`}
                >
                  <span className="text-muted-foreground">Ours</span>
                  {bar(pct(r.ours), 'bg-chart-1')}
                  <Share value={r.ours} unit="tries" compact />
                  <span className="text-muted-foreground">Plain guess</span>
                  {bar(pct(r.guess), 'bg-chart-2')}
                  <Share value={r.guess} unit="tries" compact />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

type HistoryProps = RowsProps & { kinds: (keyof typeof HISTORY)[] }

/** Records: shown as what happened, with no verdict. */
export function HistoryBlock({ rows, kinds }: HistoryProps) {
  return (
    <Block
      title="History only"
      sub="Shown as what happened, not as a forecast: the test did not find that earlier games predict later ones."
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.kind} id={r.kind} className="py-2 first:pt-0 last:pb-0">
            {CLAIMS[r.kind]}
          </li>
        ))}
        {kinds.map((k) => (
          <li key={k} className="py-2 first:pt-0 last:pb-0">
            {HISTORY[k]}
          </li>
        ))}
      </ul>
    </Block>
  )
}

export function TooFewBlock({ rows }: RowsProps) {
  if (rows.length === 0) return null
  return (
    <Block
      className="mt-4"
      title={RESULT_WORD.too_few_games}
      sub="Not enough games to test these calls yet."
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li
            key={r.kind}
            id={r.kind}
            className="flex flex-wrap items-baseline justify-between gap-2 py-2 first:pt-0 last:pb-0"
          >
            <span>{CLAIMS[r.kind]}</span>
            {r.ours && <Share value={r.ours} unit="tries" className="text-label" />}
          </li>
        ))}
      </ul>
    </Block>
  )
}
