import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { EvalRow, LeagueFact, Note, Rate, ReferenceOut } from '@/api/generated'
import { useReference } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { Status } from '@/components/scout/shell'
import { BarRows, Segmented, TableWrap, VerdictBand } from '@/components/scout/viz'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/reference')({ component: Reference })

const KIND = {
  ban_in_list: 'Real ban was among the five shown',
  ban_names_gone: 'Shown bans taken by the end of the draft',
  pick_in_list: 'Real pick was among the five shown for its role',
  pick_first: 'Real pick was the first one shown',
  role_first: 'Role picked was the role shown first',
} as const
const SCOPE = { all: 'All lists', sure: 'Clear first choice', open: 'Open lists' } as const

type Fact = { title: string; extra?: Record<string, string> }
/** League facts in words, grouped. The backend sends only codes and counts; these name exactly what is counted. */
const GROUPS: { title: string; facts: [LeagueFact['code'], Fact][] }[] = [
  {
    title: 'Lanes and gold',
    facts: [
      ['lane_gold', { title: 'Won after a top-third lane gold lead at 15:00', extra: { expected: 'Wins expected from team strength alone' } }],
      ['closing', { title: 'Won when 2,000+ gold ahead at 15:00' }],
    ],
  },
  {
    title: 'Objectives',
    facts: [
      ['dragon_3', { title: 'Team with the third dragon won', extra: { soul: 'Team with the dragon soul won' } }],
      ['herald', { title: 'Team that took the first herald took a mid turret within 90 s' }],
      ['baron', { title: 'Turret taken within 90 s after a baron' }],
      ['deaths_before', { title: 'Side that lost players in the 30 s before an objective lost it', extra: { stronger_team: 'Same, when that side was the stronger team' } }],
    ],
  },
  {
    title: 'Vision',
    facts: [['ward_objective', { title: 'Only team with a control ward by the river 90 s before took the dragon', extra: { baron: 'Same, for the baron' } }]],
  },
  {
    title: 'Draft and Fearless',
    facts: [
      ['fearless_drain', { title: 'Game 1 picks from outside the meta top 20', extra: { game_5: 'Game 5 picks from outside the meta top 20' } }],
      ['signature_bans', { title: "Player's signature champion banned when open" }],
    ],
  },
]

const pct = (r?: Rate | null) => (r && r.n && !r.hidden ? (100 * r.x) / r.n : undefined)
const add = (a: Rate, b: Rate): Rate => ({ ...a, x: a.x + b.x, n: a.n + b.n })

function Reference() {
  const q = useReference({ query: { staleTime: Infinity } })
  const r = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <div className="relative py-2">
        <p className="font-mono text-caption tracking-[0.12em] text-brand uppercase">Session 10 · Accuracy</p>
        <h1 className="mt-1 text-page font-semibold tracking-[-0.02em]">Can you trust the draft lists?</h1>
        <p className="mt-1 text-muted-foreground">Each list is tested against real later games, across every team in the data.</p>
      </div>
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {r && <Body r={r} />}
    </>
  )
}

function Body({ r }: { r: ReferenceOut }) {
  const seasons = [...new Set(r.evaluation.map((e) => e.season))].sort()
  const latest = seasons.at(-1) ?? 0
  const [season, setSeason] = useState<number>(latest)
  const row = (kind: EvalRow['kind'], phase: number) => r.evaluation.find((e) => e.season === season && e.kind === kind && e.phase === phase && e.scope === 'all' && e.shown === 5)
  const [banP1, banP2, pickP1, pickP2] = [row('ban_in_list', 1), row('ban_in_list', 2), row('pick_in_list', 1), row('pick_in_list', 2)]
  const gate = r.win_gate.find((g) => g.season === season)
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
    const lead = pct(t.league) !== undefined ? Math.round(pct(t.hit)!) - Math.round(pct(t.league)!) : undefined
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
  const items = [...verdict('pick', 'just listing the most-picked champions', both(pickP1, pickP2)), ...verdict('ban', 'just listing the most-banned champions', both(banP1, banP2))]
  const bars = [
    ['Bans, first round', banP1],
    ['Picks, first round', pickP1],
    ['Bans, second round', banP2],
    ['Picks, second round', pickP2],
  ] as const
  const steps = r.by_step.map((s) => ({ step: s.step, hit: s.hit, pct: pct(s.hit) ?? 0, ban: s.step <= 6 || (s.step > 12 && s.step <= 16) }))
  return (
    <>
      <VerdictBand kicker={`Tested on ${season} games`} items={items} empty="Not enough tested steps to say." />
      <div className="mt-3 flex items-center gap-3 text-label text-muted-foreground">
        Season tested
        <Segmented label="Season" options={seasons.map((s) => ({ value: String(s), label: String(s) }))} value={String(season)} onChange={(v) => setSeason(Number(v))} />
      </div>

      <Grid2>
        <Card title="How often the real action was in our five" sub="The tick is a plain list of the five most-picked (or most-banned) champions of the last 60 games.">
          <BarRows items={bars.flatMap(([label, e]) => (e ? [{ key: label, label, rate: e.hit, league: pct(e.league) }] : []))} />
        </Card>
        <Card title="Where in the draft do the lists hold?" sub={`The 20 steps in draft order, ${latest}: the real action was among the five shown.`}>
          {steps.length === 0 ? (
            <p className="text-muted-foreground">This export ran without the step test.</p>
          ) : (
            <div role="img" aria-label="Share of drafts where the real action was among the five shown, at each of the 20 draft steps" className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={steps} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <XAxis dataKey="step" stroke="var(--border)" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} interval={1} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} stroke="var(--border)" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} width={40} />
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
            <span><span className="mr-1.5 inline-block size-2.5 bg-chart-3" />Ban steps</span>
            <span><span className="mr-1.5 inline-block size-2.5 bg-chart-1" />Pick steps</span>
          </p>
        </Card>
      </Grid2>

      {gate && (
        <div className="mt-4">
          <Card
            title="Does the draft add to the season record?"
            sub={gate.verdict === 'edge' ? `${season}: yes, calling winners from the draft beats the record alone.` : gate.verdict === 'nothing' ? `${season}: no clear gain from the draft over the record alone.` : `${season}: untested, no earlier season to fit on.`}
          >
            <BarRows
              tone="chart-3"
              items={[
                { key: 'r', label: 'Better season record', rate: gate.record_only },
                ...(gate.verdict === 'untested' ? [] : [{ key: 'd', label: 'Record plus draft', rate: gate.record_plus_draft }]),
              ]}
            />
          </Card>
        </div>
      )}

      <Section title="What is true across the league?" sub="Measured once on 2025-26 games: context beside a team's numbers, never a verdict.">
        <div className="grid gap-4 xl:grid-cols-2">
          {GROUPS.map((g) => (
            <Card key={g.title} title={g.title}>
              <BarRows
                tone="chart-3"
                items={g.facts.flatMap(([code, meta]) => {
                  const f = r.league_facts.find((x) => x.code === code)
                  return f ? [{ key: code, label: meta.title, rate: f.rate }, ...Object.entries(f.extra).map(([k, rate]) => ({ key: `${code}${k}`, label: meta.extra?.[k] ?? k, rate }))] : []
                })}
              />
            </Card>
          ))}
        </div>
      </Section>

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
                  <tr key={`${e.season}${e.kind}${e.phase}${e.scope}${e.shown}`} className="h-9 border-b border-border row-live">
                    <td>{e.season}</td>
                    <td>{KIND[e.kind]}</td>
                    <td>{e.phase ?? '—'}</td>
                    <td className="text-muted-foreground">{SCOPE[e.scope]}</td>
                    <td className="xn text-right">{e.shown}</td>
                    <td className="text-right"><RateText rate={e.hit} /></td>
                    <td className="text-right text-muted-foreground">{e.league ? <RateText rate={e.league} compact /> : '—'}</td>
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
          {r.notes.flatMap((n) => noteText(n) ?? []).map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </details>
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
