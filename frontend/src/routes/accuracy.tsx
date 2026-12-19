import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { CheckKey, EvalKind, EvalRow, Rate, ReferenceOut } from '@/api/generated'
import { useReference } from '@/api/generated'
import { noteText } from '@/components/shared/note-text'
import { RateText } from '@/components/legacy/rate'
import { Card, Grid2 } from '@/components/legacy/section'
import { Status } from '@/components/legacy/page-head'
import { BarRows, Segmented, TableWrap, VerdictBand } from '@/components/legacy/viz'
import { percent, solid } from '@/lib/stats/rate'

export const Route = createFileRoute('/accuracy')({ component: Reference })

const KIND: Record<EvalKind, string> = {
  ban_in_list: 'Real ban was among the five shown',
  ban_names_gone: 'Shown bans taken by the end of the draft',
  pick_in_list: 'Real pick was among the five shown for its role',
  pick_first: 'Real pick was the first one shown',
  role_first: 'Role picked was the role shown first',
  next_game_in_list: 'Real pick was among the ten shown for its role in the next-game list',
  instead_in_list: 'Real pick was among the three shown instead',
}
const SCOPE = { all: 'All lists', sure: 'Clear first choice', open: 'Open lists' } as const

const pct = (r?: Rate | null) => (r && r.n ? (100 * r.x) / r.n : undefined)
const add = (a: Rate, b: Rate): Rate => ({ ...a, x: a.x + b.x, n: a.n + b.n })

function Reference() {
  const q = useReference({ query: { staleTime: Infinity } })
  const r = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <div className="relative py-2">
        <h1 className="text-page font-semibold tracking-[-0.02em]">
          Can you trust the draft lists?
        </h1>
        <p className="mt-1 text-muted-foreground">
          Each list is tested against real later games, across every team in the data.
        </p>
      </div>
      <Status pending={q.isPending} res={q.data} />
      {r && <Body r={r} />}
    </>
  )
}

function Body({ r }: { r: ReferenceOut }) {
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
  const both = (a?: EvalRow, b?: EvalRow) => {
    const rows = [a, b].filter((e): e is EvalRow => !!e)
    if (rows.length === 0) return undefined
    const hit = rows.map((e) => e.hit).reduce(add)
    const lg = rows.map((e) => e.league)
    const league = lg.every((l): l is Rate => !!l) ? lg.reduce(add) : null
    return { hit, league }
  }
  const verdict = (name: string, plain: string, t?: ReturnType<typeof both>) => {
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
  const items = [
    ...verdict('pick', 'just listing the most-picked champions', both(pickP1, pickP2)),
    ...verdict('ban', 'just listing the most-banned champions', both(banP1, banP2)),
  ]
  const bars = [
    ['Bans, first phase', banP1],
    ['Picks, first phase', pickP1],
    ['Bans, second phase', banP2],
    ['Picks, second phase', pickP2],
  ] as const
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
  const draftAdds = draft?.evidence === 'repeats'
  const steps = r.by_step.map((s) => ({
    step: s.step,
    hit: s.hit,
    pct: pct(s.hit) ?? 0,
    ban: s.step <= 6 || (s.step > 12 && s.step <= 16),
  }))
  return (
    <>
      <VerdictBand items={items} empty="Not enough tested steps to say." />
      <div className="mt-3 flex items-center gap-3 text-label text-muted-foreground">
        Season tested
        <Segmented
          label="Season"
          options={seasons.map((s) => ({ value: String(s), label: String(s) }))}
          value={String(season)}
          onChange={(v) => setSeason(Number(v))}
        />
      </div>

      <Grid2>
        <Card
          title="How often the real action was in our five"
          sub="The tick is a plain list of the five most-picked (or most-banned) champions of the last 60 games."
        >
          <BarRows
            items={bars.flatMap(([label, e]) =>
              e ? [{ key: label, label, rate: e.hit, league: pct(e.league) }] : [],
            )}
          />
        </Card>
        <Card
          title="Where in the draft do the lists hold?"
          sub={`The 20 steps in draft order, ${latest}: the real action was among the five shown.`}
        >
          {steps.length === 0 ? (
            <p className="text-muted-foreground">This export ran without the step test.</p>
          ) : (
            <div
              role="img"
              aria-label="Share of drafts where the real action was among the five shown, at each of the 20 draft steps"
              className="h-56"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={steps} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <XAxis
                    dataKey="step"
                    stroke="var(--border)"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    interval={1}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    stroke="var(--border)"
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    width={40}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--accent-tint)' }}
                    content={({ payload }) => {
                      const d = payload?.[0]?.payload as (typeof steps)[number] | undefined
                      return d ? (
                        <div className="rounded-md border border-border bg-card p-2 text-label shadow-3">
                          Step {d.step} ({d.ban ? 'ban' : 'pick'}): <RateText rate={d.hit} />
                        </div>
                      ) : null
                    }}
                  />
                  <Bar dataKey="pct" isAnimationActive={false}>
                    {steps.map((s) => (
                      <Cell key={s.step} fill={s.ban ? 'var(--chart-3)' : 'var(--chart-1)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-2 flex gap-5 text-label text-muted-foreground">
            <span>
              <span className="mr-1.5 inline-block size-2.5 bg-chart-3" />
              Ban steps
            </span>
            <span>
              <span className="mr-1.5 inline-block size-2.5 bg-chart-1" />
              Pick steps
            </span>
          </p>
        </Card>
      </Grid2>

      {winBars.length > 0 && (
        <div className="mt-4">
          <Card
            title="Does the draft add to the season record?"
            sub={
              draft?.games
                ? `${draft.season ?? latest}: ${draftAdds ? 'yes' : 'no'}, ${draftAdds ? 'champion picks call winners better' : 'champion picks call winners no better'} than rating and side alone, over ${draft.games} games.`
                : 'The draft test did not run in this export.'
            }
          >
            <BarRows tone="chart-3" items={winBars} />
          </Card>
        </div>
      )}

      <details className="mt-8 rounded-lg border border-border bg-card shadow-1 p-5">
        <summary className="cursor-pointer text-section font-semibold">Show all tests</summary>
        <div className="mt-3">
          <TableWrap>
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">Season</th>
                  <th className="py-1.5 font-medium">What was checked</th>
                  <th className="py-1.5 font-medium">Phase</th>
                  <th className="py-1.5 font-medium">Lists</th>
                  <th className="py-1.5 text-right font-medium">Names shown</th>
                  <th className="py-1.5 text-right font-medium">Our list</th>
                  <th className="py-1.5 text-right font-medium">Plain list</th>
                </tr>
              </thead>
              <tbody>
                {r.evaluation.map((e) => (
                  <tr
                    key={`${e.season}${e.key}${e.kind}${e.phase}${e.lists}${e.shown}`}
                    className="h-9 border-b border-border row-live"
                  >
                    <td>{e.season}</td>
                    <td>{KIND[e.kind]}</td>
                    <td>{e.phase ?? '—'}</td>
                    <td className="text-muted-foreground">{e.lists ? SCOPE[e.lists] : '—'}</td>
                    <td className="xn text-right">{e.shown}</td>
                    <td className="text-right">
                      <RateText rate={e.hit} />
                    </td>
                    <td className="text-right text-muted-foreground">
                      {e.league ? <RateText rate={e.league} compact /> : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </div>
      </details>

      <details className="mt-3 rounded-lg border border-border bg-card shadow-1 p-5">
        <summary className="cursor-pointer text-section font-semibold">Accuracy notes</summary>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          {r.notes.map((n) => (
            <li key={n.code}>{noteText(n)}</li>
          ))}
        </ul>
      </details>
    </>
  )
}
