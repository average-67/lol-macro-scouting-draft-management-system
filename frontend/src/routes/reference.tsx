import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { EvalRow, LeagueFact, Note, Rate, ReferenceOut } from '@/api/generated'
import { useReference } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { Status } from '@/components/scout/shell'
import { BarRows, Kpi, KpiStrip, Limited, Segmented, TableWrap, VerdictBand } from '@/components/scout/viz'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/reference')({ component: Reference })

const KIND = {
  ban_in_list: 'The real ban was in the five shown',
  ban_names_gone: 'Names shown as bans were gone by the end',
  pick_in_list: 'The real pick was in the list for its role',
  pick_first: 'The real pick was the first shown',
  role_first: 'The role picked was the one shown first',
} as const
const SHORT = { ban_in_list: 'Ban in the five shown', ban_names_gone: 'Shown bans gone', pick_in_list: 'Pick in its role list', pick_first: 'Pick was the first shown', role_first: 'Role shown first' } as const
const SCOPE = { all: 'all lists', sure: 'clear first choices', open: 'open lists' } as const

/** League facts in words. The backend sends only codes and counts; these name what is counted. */
const FACTS: Record<LeagueFact['code'], { title: string; extra?: Record<string, string> }> = {
  lane_gold: { title: 'Lane gold at 15:00 went the way the champion matchup called', extra: { expected: 'Called by team strength alone' } },
  closing: { title: 'Teams 2,000+ gold ahead at 15:00 won' },
  fearless_drain: { title: 'Game 1 picks from outside the meta top 20', extra: { game_5: 'Game 5 picks from outside the meta top 20' } },
  dragon_3: { title: 'Third dragon takes', extra: { soul: 'Soul takes' } },
  deaths_before: { title: 'Objectives with deaths before them', extra: { stronger_team: 'Objectives of the stronger team' } },
  herald: { title: 'First heralds' },
  ward_objective: { title: 'Dragons with wards placed before', extra: { baron: 'Barons with wards placed before' } },
  baron: { title: 'Barons taken' },
  signature_bans: { title: 'Games with a signature ban' },
}

const pct = (r?: Rate | null) => (r && r.n && !r.hidden ? (100 * r.x) / r.n : undefined)

function Reference() {
  const q = useReference({ query: { staleTime: Infinity } })
  const r = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <div className="relative py-2">
        <p className="font-mono text-caption tracking-[0.12em] text-brand uppercase">Session 10 · Method</p>
        <h1 className="mt-1 text-page font-semibold tracking-[-0.02em]">League facts and how far the lists hold</h1>
        <p className="mt-1 text-muted-foreground">Measured over every team in the data, not one scouted team.</p>
      </div>
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {r && <Body r={r} />}
    </>
  )
}

function Body({ r }: { r: ReferenceOut }) {
  const seasons = [...new Set(r.evaluation.map((e) => e.season))].sort()
  const [season, setSeason] = useState<number>(seasons.at(-1) ?? 0)
  const rows = (kind: EvalRow['kind'], phase: number | null, scope: EvalRow['scope'] = 'all', shown = 5) =>
    r.evaluation.find((e) => e.season === season && e.kind === kind && e.phase === phase && e.scope === scope && e.shown === shown)
  const banP1 = rows('ban_in_list', 1)
  const banP2 = rows('ban_in_list', 2)
  const pickP1 = rows('pick_in_list', 1)
  const pickP2 = rows('pick_in_list', 2)
  const gate = r.win_gate.find((g) => g.season === season)
  const items: { lead: string; rest?: React.ReactNode }[] = []
  if (pickP1 && solid(pickP1.hit))
    items.push({
      lead: `In ${season} the pick list held the real pick in ${percent(pickP1.hit)}% of first-phase steps.`,
      rest: (
        <>
          <RateText rate={pickP1.hit} />
          {pickP1.league && <> against a plain most-picked list at {percent(pickP1.league)}%.</>}
        </>
      ),
    })
  if (banP1 && solid(banP1.hit))
    items.push({
      lead: `The ban list held the real ban in ${percent(banP1.hit)}% of first-phase steps.`,
      rest: (
        <>
          <RateText rate={banP1.hit} />
          {banP1.league && <> against a plain most-banned list at {percent(banP1.league)}%.</>}
        </>
      ),
    })
  if (gate)
    items.push({
      lead: gate.verdict === 'edge' ? 'The draft adds to the season record when calling winners.' : gate.verdict === 'nothing' ? 'The draft does not add to the season record when calling winners.' : 'Calling winners from the draft is untested for this season.',
      rest: gate.verdict === 'untested' ? 'No earlier season to fit on.' : <>Record alone <RateText rate={gate.record_only} />, record plus draft <RateText rate={gate.record_plus_draft} />.</>,
    })
  const hitKpi = (label: string, row?: EvalRow) => row && <Kpi label={label} rate={row.hit} leaguePct={pct(row.league)} note="Plain list of the same length" />
  const steps = r.by_step.map((s) => ({ step: s.step, hit: s.hit, pct: pct(s.hit) ?? 0, ban: s.step <= 6 || (s.step > 12 && s.step <= 16) }))
  return (
    <>
      <VerdictBand kicker={`How far the lists can be trusted, ${season}`} items={items} empty="Not enough tested steps to say." />
      <KpiStrip>
        {hitKpi('Ban list held, phase 1', banP1)}
        {hitKpi('Ban list held, phase 2', banP2)}
        {hitKpi('Pick list held, phase 1', pickP1)}
        {hitKpi('Pick list held, phase 2', pickP2)}
      </KpiStrip>
      <div className="mt-3 flex items-center gap-3 text-label text-muted-foreground">
        Season tested
        <Segmented label="Season" options={seasons.map((s) => ({ value: String(s), label: String(s) }))} value={String(season)} onChange={(v) => setSeason(Number(v))} />
        <span className="text-faint">Each list is scored against what teams really did, game by game.</span>
      </div>

      <Grid2>
        <Card title="Which lists held, and beat a plain list?" sub={`Steps scored in ${season}, all lists; the tick is the league's plain list of the same length`}>
          <BarRows
            items={r.evaluation
              .filter((e) => e.season === season && e.scope === 'all' && e.shown === 5)
              .map((e) => ({ key: `${e.kind}${e.phase}`, label: `${SHORT[e.kind]}, phase ${e.phase}`, rate: e.hit, league: pct(e.league) }))}
          />
        </Card>
        <Card title="At which step do the lists hold?" sub="The 20 steps in draft order, latest season only: the real action was in the five shown">
          {steps.length === 0 ? (
            <p className="text-muted-foreground">This export ran without the step test.</p>
          ) : (
            <div role="img" aria-label="Hit rate at each of the 20 draft steps" className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={steps} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <XAxis dataKey="step" stroke="var(--border)" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} interval={1} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} stroke="var(--border)" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} width={40} />
                  <Tooltip
                    cursor={{ fill: 'var(--accent-tint)' }}
                    content={({ payload }) => {
                      const d = payload?.[0]?.payload as (typeof steps)[number] | undefined
                      return d ? (
                        <div className="rounded-md border border-border bg-card p-2 text-label shadow-lg">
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
            <span><span className="mr-1.5 inline-block size-2.5 bg-chart-3" />Ban steps</span>
            <span><span className="mr-1.5 inline-block size-2.5 bg-chart-1" />Pick steps</span>
          </p>
        </Card>
        <Card title="What is true across the league?" sub="Measured once on 2025-26: context beside a team's numbers, never a verdict">
          <ul className="space-y-5">
            {r.league_facts.map((f) => (
              <li key={f.code}>
                <BarRows
                  items={[
                    { key: f.code, label: <span title={FACTS[f.code].title}>{FACTS[f.code].title}</span>, rate: f.rate },
                    ...Object.entries(f.extra).map(([k, rate]) => ({ key: `${f.code}${k}`, label: FACTS[f.code].extra?.[k] ?? k, rate })),
                  ]}
                  tone="chart-3"
                />
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Does the draft add to the season record?" sub="Games called right: the better season record alone, then the record plus the draft (champion win rates of the five picks)">
          <ul className="space-y-5">
            {r.win_gate.map((g) => (
              <li key={g.season}>
                <p className="mb-2 font-medium">
                  {g.season}: {g.verdict === 'edge' ? 'the draft adds a clear edge' : g.verdict === 'nothing' ? 'no clear gain from the draft' : 'untested, no earlier season to fit on'}
                </p>
                <BarRows
                  items={[
                    { key: 'r', label: 'Record alone', rate: g.record_only },
                    ...(g.verdict === 'untested' ? [] : [{ key: 'd', label: 'Record plus draft', rate: g.record_plus_draft }]),
                  ]}
                  tone="chart-3"
                />
              </li>
            ))}
          </ul>
        </Card>
      </Grid2>

      <Section title="Every list tested" sub="How often each list held what teams really did, with the league's plain list of the same length beside it">
        <TableWrap>
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Season</th>
                <th className="py-1.5 font-medium">Test</th>
                <th className="py-1.5 font-medium">Phase</th>
                <th className="py-1.5 font-medium">Lists</th>
                <th className="py-1.5 text-right font-medium">Shown</th>
                <th className="py-1.5 text-right font-medium">Held</th>
                <th className="py-1.5 text-right font-medium">Plain list</th>
              </tr>
            </thead>
            <tbody>
              <Limited items={r.evaluation} cols={7}>
                {(e) => (
                  <tr key={`${e.season}${e.kind}${e.phase}${e.scope}${e.shown}`} className="h-9 border-b border-border row-live">
                    <td>{e.season}</td>
                    <td>{KIND[e.kind]}</td>
                    <td>{e.phase ?? '—'}</td>
                    <td className="text-muted-foreground">{SCOPE[e.scope]}</td>
                    <td className="xn text-right">{e.shown}</td>
                    <td className="text-right"><RateText rate={e.hit} /></td>
                    <td className="text-right text-muted-foreground">{e.league ? <RateText rate={e.league} compact /> : '—'}</td>
                  </tr>
                )}
              </Limited>
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section title="Notes on the method">
        <ul className="space-y-2 text-muted-foreground">
          {r.notes.flatMap((n) => noteText(n) ?? []).map((t, i) => (
            <li key={i} className="border-b border-border pb-2">{t}</li>
          ))}
        </ul>
      </Section>
    </>
  )
}

/** Notes whose numbers say what they mean; the others carry no figure to quote and are left to the docs. */
function noteText(n: Note): React.ReactNode | null {
  const v = n.values ?? {}
  const rates = n.rates ?? {}
  switch (n.code) {
    case 'context':
      return <>Measured over {v.first_season} to {v.last_season} games.</>
    case 'cs':
      return <>Creep score per minute carries over from one event to the next ({v.pairs} player pairs).</>
    case 'control_wards':
      return <>Control wards past the halfway line carry over from one event to the next ({v.pairs} team pairs).</>
    case 'streak_baseline':
      return rates.picked_or_banned && rates.expected ? (
        <>
          A ban dropped for a game was picked or banned again in <RateText rate={rates.picked_or_banned} />, where <RateText rate={rates.expected} /> would be expected by chance.
        </>
      ) : null
    case 'lists_chosen':
      return <>List lengths were chosen on {v.season} games from month {v.from_month} to {v.to_month}, then tested on later games.</>
    default:
      return null
  }
}
