import { useState } from 'react'
import type { CheckKey, EvalRow, Rate, ReferenceOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block, Grid2, type Line, Seg, Verdict } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { percent, solid } from '@/lib/stats/rate'
import { AllTests } from './all-tests'
import { StepChart } from './step-chart'

type Tally = { hit: Rate; league: Rate | null }

const pct = (r?: Rate | null) => (r && r.n ? (100 * r.x) / r.n : undefined)
const add = (a: Rate, b: Rate): Rate => ({ ...a, x: a.x + b.x, n: a.n + b.n })

function both(a?: EvalRow, b?: EvalRow): Tally | undefined {
  const rows = [a, b].filter((e): e is EvalRow => !!e)
  if (rows.length === 0) return undefined
  const hit = rows.map((e) => e.hit).reduce(add)
  const lg = rows.map((e) => e.league)
  const league = lg.every((l): l is Rate => !!l) ? lg.reduce(add) : null
  return { hit, league }
}

function verdict(name: string, plain: string, t?: Tally): Line[] {
  if (!t || !solid(t.hit)) return []
  const lead =
    pct(t.league) !== undefined ? Math.round(pct(t.hit)!) - Math.round(pct(t.league)!) : undefined
  return [
    {
      lead: `Our ${name} lists caught the real ${name === 'pick' ? 'pick' : 'ban'} ${percent(t.hit)}% of the time${lead === undefined ? '.' : lead > 0 ? `, ${lead} points better than ${plain}.` : `, no better than ${plain}.`}`,
      rest: (
        <>
          <RateText rate={t.hit} />
          {t.league && <> against {percent(t.league)}% for the plain list.</>}
        </>
      ),
    },
  ]
}

function WinBlock({ r, latest }: { r: ReferenceOut; latest: number }) {
  const test = (key: CheckKey) => r.tests.find((t) => t.key === key)
  const [gate, estimate, draft] = [test('win_gate'), test('win_estimate'), test('win_draft')]
  const winBars = [
    ...(gate?.hit
      ? [{ key: 'gate', label: 'Clearly better season record won', rate: gate.hit }]
      : []),
    ...(gate?.league
      ? [{ key: 'blue', label: 'Blue side won, same games', rate: gate.league }]
      : []),
    ...(estimate?.hit
      ? [{ key: 'estimate', label: 'Favourite by rating and side won', rate: estimate.hit }]
      : []),
  ]
  if (winBars.length === 0) return null
  const draftAdds = draft?.evidence === 'repeats'
  return (
    <Block
      className="mt-[18px]"
      title="Does the draft add to the season record?"
      sub={
        draft?.games
          ? `${draft.season ?? latest}: ${draftAdds ? 'yes' : 'no'}, ${draftAdds ? 'champion picks call winners better' : 'champion picks call winners no better'} than rating and side alone, over ${draft.games} games.`
          : 'The draft test did not run in this export.'
      }
    >
      <BarList tone="chart-3" items={winBars} />
    </Block>
  )
}

export function AccuracyBody({ r }: { r: ReferenceOut }) {
  const seasons = [...new Set(r.evaluation.map((e) => e.season))].sort()
  const latest = seasons.at(-1) ?? 0
  const [season, setSeason] = useState<number>(latest)
  const row = (kind: EvalRow['kind'], phase: number) =>
    r.evaluation.find(
      (e) =>
        e.season === season &&
        e.key === 'draft_lists' &&
        e.kind === kind &&
        e.phase === phase &&
        e.lists === 'all' &&
        e.shown === 5,
    )
  const [banP1, banP2, pickP1, pickP2] = [
    row('ban_in_list', 1),
    row('ban_in_list', 2),
    row('pick_in_list', 1),
    row('pick_in_list', 2),
  ]
  const lines = [
    ...verdict('pick', 'just listing the most-picked champions', both(pickP1, pickP2)),
    ...verdict('ban', 'just listing the most-banned champions', both(banP1, banP2)),
  ]
  const bars = [
    ['Bans, first phase', banP1],
    ['Picks, first phase', pickP1],
    ['Bans, second phase', banP2],
    ['Picks, second phase', pickP2],
  ] as const
  return (
    <>
      <Verdict lines={lines} empty="Not enough tested steps to say." />
      <div className="mt-3 flex items-center gap-3 text-label text-muted-foreground">
        Season tested
        <Seg
          label="Season"
          options={seasons.map((s) => [String(s), String(s)] as const)}
          value={String(season)}
          onChange={(v) => setSeason(Number(v))}
        />
      </div>
      <Grid2>
        <Block
          title="How often the real action was in our five"
          sub="The tick is a plain list of the five most-picked (or most-banned) champions of the last 60 games."
        >
          <BarList
            items={bars.flatMap(([label, e]) =>
              e ? [{ key: label, label, rate: e.hit, ref: pct(e.league) }] : [],
            )}
          />
        </Block>
        <StepChart byStep={r.by_step} latest={latest} />
      </Grid2>
      <WinBlock r={r} latest={latest} />
      <AllTests r={r} />
    </>
  )
}
