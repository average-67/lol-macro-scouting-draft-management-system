import type { AccuracyRow } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/count'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { KpiStat } from '@/components/shared/viz'
import { KpiStrip } from '@/components/shared/layout'
import type { Share as ShareValue } from '@/api/generated'
import { greyClass, pct, xOfN } from '@/lib/stats/count'
import { RESULT_WORD, sampleText } from '@/lib/text/verdict'
import { CLAIMS, HISTORY } from './accuracy-copy'
import { counted, MAP_KINDS, recordReason, tally } from './accuracy-model'

function MapIcon({ kind }: { kind: string }) {
  if (!MAP_KINDS.has(kind)) return null
  return <img src={MAP_IMAGE} alt="" className="size-5 shrink-0 rounded-sm" />
}

const Marker = () => (
  <span
    aria-hidden
    className="mt-1.5 size-2 shrink-0 rounded-full border border-muted-foreground/60"
  />
)

const dot = 'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full'

/** Ours against the plain guess on the same tries: two dots on one 0-100% track. */
function CallDumbbell({ ours, guess }: { ours: ShareValue; guess: ShareValue }) {
  const a = pct(ours)
  const b = pct(guess)
  return (
    <span className={`mt-1 grid gap-1 ${greyClass(ours)}`}>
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
        Ours {Math.round(a)}% ({xOfN(ours, 'tries')}), plain guess {Math.round(b)}% (
        {xOfN(guess, 'tries')})
      </span>
    </span>
  )
}

type RowsProps = { rows: AccuracyRow[] }

/** Three counts at the top: holds up, record only, too few games. */
export function SummaryStrip({ rows }: RowsProps) {
  const t = tally(rows)
  const tested = `of ${t.held + t.record} tested calls`
  return (
    <KpiStrip>
      <KpiStat
        label="Holds up"
        value={t.held}
        n={tested}
        note="Beat a plain guess on unseen games"
      />
      <KpiStat
        label="Record only"
        value={t.record}
        n={tested}
        note="Tested, but earlier games did not predict later ones."
      />
      <KpiStat
        label={RESULT_WORD.too_few_games}
        value={t.tooFew}
        n={`of ${t.total} calls`}
        note="Not enough games to test"
      />
    </KpiStrip>
  )
}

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
              <span className="flex items-center gap-2">
                <MapIcon kind={r.kind} />
                <span className="font-medium">{CLAIMS[r.kind]}</span>
                <span className="ml-auto text-label text-muted-foreground">
                  {r.better ? 'Beats the plain guess' : 'Does not beat the plain guess'}
                </span>
              </span>
              {counted(r) ? (
                <CallDumbbell ours={r.ours} guess={r.guess} />
              ) : (
                <span className="mt-1 block text-label text-muted-foreground">
                  Rate test{sampleText(r) && ` on ${sampleText(r)}`}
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
          <li key={r.kind} id={r.kind} className="flex items-start gap-2 py-2 first:pt-0 last:pb-0">
            <Marker />
            <MapIcon kind={r.kind} />
            <span>
              {CLAIMS[r.kind]}
              <span className="block text-label text-muted-foreground">
                {recordReason()}
                {sampleText(r) && ` Tested on ${sampleText(r)}.`}
              </span>
            </span>
          </li>
        ))}
        {kinds.map((k) => (
          <li key={k} className="flex items-start gap-2 py-2 first:pt-0 last:pb-0">
            <Marker />
            <MapIcon kind={k} />
            <span>
              {HISTORY[k]}
              <span className="block text-label text-muted-foreground">
                No test: a record, not a forecast.
              </span>
            </span>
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
            <span className="flex items-center gap-2">
              <Marker />
              {CLAIMS[r.kind]}
              <span className="text-label text-muted-foreground">Too few games to test</span>
            </span>
            {r.ours && <Share value={r.ours} unit="tries" className="text-label" />}
          </li>
        ))}
      </ul>
    </Block>
  )
}
