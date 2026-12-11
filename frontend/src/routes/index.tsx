import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { ChampionStat, DraftHabitsOut, Filters, Rate } from '@/api/generated'
import { useDraftHabits, useFearless, useFilters, useTeams } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { RateBar, RateText } from '@/components/scout/rate'
import { Panel, Section } from '@/components/scout/section'
import { percent, solid } from '@/lib/rate'

type Search = { team: string; window?: string }

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): Search => ({
    team: typeof search.team === 'string' ? search.team : 'team-liquid-alienware',
    window: typeof search.window === 'string' ? search.window : undefined,
  }),
  component: Report,
})

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

function windowLabel(value: string, filters?: Filters) {
  if (value === 'all') return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches) return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return filters?.events.find((e) => slugOf(e.value) === value)?.value ?? value
}

function Report() {
  const { team, window } = Route.useSearch()
  const navigate = useNavigate({ from: '/' })
  const teams = useTeams()
  const filters = useFilters(team)
  const habits = useDraftHabits(team, { window })
  const fearless = useFearless(team, { window })

  const teamList = teams.data?.status === 200 ? teams.data.data : []
  const teamName = teamList.find((t) => t.slug === team)?.name ?? team
  const f = filters.data?.status === 200 ? filters.data.data : undefined
  const current = window ?? f?.meta?.value ?? 'all'
  const h = habits.data?.status === 200 ? habits.data.data : undefined

  return (
    <div className="min-h-svh">
      <header className="border-b border-border">
        <div className="mx-auto flex h-13 max-w-[1040px] items-center gap-7 px-8">
          <span className="flex items-center gap-2.5 text-[14px] font-semibold">
            <img src="/logo.png" alt="" className="h-[26px]" />
            Draft prep
          </span>
          <nav className="flex gap-0.5">
            <a className="rounded-md bg-secondary px-2.5 py-1">Report</a>
            <a className="rounded-md px-2.5 py-1 text-muted-foreground">Compare</a>
            <a className="rounded-md px-2.5 py-1 text-muted-foreground">Draft helper</a>
          </nav>
          <label className="ml-auto flex items-center gap-2 text-muted-foreground">
            Opponent
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              value={team}
              onChange={(e) => navigate({ search: { team: e.target.value } })}
            >
              {teamList.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-8 pt-9 pb-18">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-page font-semibold tracking-[-0.02em]">{teamName}</h1>
            <p className="mt-1 text-muted-foreground">
              {windowLabel(current, f)}
              {h && ` · ${h.games} games`}
              {current === f?.meta?.value && ' · meta window'}
            </p>
          </div>
          <select
            aria-label="Window"
            className="rounded-[3px] border border-border bg-background px-2 py-1 text-label text-muted-foreground"
            value={current}
            onChange={(e) => navigate({ search: { team, window: e.target.value } })}
          >
            {f?.windows?.map((w) => (
              <option key={w.value} value={w.value}>
                {windowLabel(w.value, f)} ({w.games})
              </option>
            ))}
          </select>
        </div>

        {habits.isPending && <p className="mt-10 text-faint">Loading…</p>}
        {habits.data && habits.data.status !== 200 && <p className="mt-10 text-faint">No games for this filter.</p>}
        {h && <Body habits={h} />}
        {fearless.data?.status === 200 && fearless.data.data.champions.length > 0 && (
          <Section title="How their draft shifts in Fearless" sub="Picked or banned in each game of a series, out of their games where it was still open · — too few or none">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">Champion</th>
                  {[1, 2, 3, 4, 5].map((g) => (
                    <th key={g} className="py-1.5 text-right font-medium">
                      Game {g}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fearless.data.data.champions.map((row) => (
                  <tr key={row.champion} className="h-9 border-b border-border hover:bg-accent">
                    <td>
                      <span className="flex items-center gap-2.5">
                        <ChampionIcon name={row.champion} />
                        {row.champion}
                      </span>
                    </td>
                    {row.team.map((r, i) => (
                      <td key={i} className="text-right">
                        <RateText rate={r} compact />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}
      </main>

      <footer className="border-t border-border py-5 text-label text-muted-foreground">
        <div className="mx-auto max-w-[1040px] px-8">
          <p>
            Draft prep isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or
            managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
          </p>
          <p className="mt-1.5 text-faint">Match data: GRID.</p>
        </div>
      </footer>
    </div>
  )
}

// A verdict needs a solid rate and a real habit, not one game in five.
const strong = (rate: Rate) => solid(rate) && percent(rate) >= 25

function Body({ habits: h }: { habits: DraftHabitsOut }) {
  const { record } = h
  const verdicts: { lead: string; rest: React.ReactNode }[] = []
  const ban = h.first_bans[0]
  if (ban && strong(ban.rate))
    verdicts.push({ lead: `Plan around ${ban.champion}.`, rest: <>Their most common first-phase ban: <RateText rate={ban.rate} />.</> })
  const pick = h.first_picks[0]
  if (pick && strong(pick.rate))
    verdicts.push({ lead: `Expect ${pick.champion} early.`, rest: <>Picked in their first phase in <RateText rate={pick.rate} />.</> })
  if (solid(record.blue) && solid(record.red) && Math.abs(percent(record.blue) - percent(record.red)) >= 15) {
    const better = percent(record.blue) > percent(record.red) ? 'blue' : 'red'
    verdicts.push({ lead: `They win more on ${better} side.`, rest: <>Blue <RateText rate={record.blue} />, red <RateText rate={record.red} />.</> })
  }

  const slots = (kind: 'ban' | 'pick') => h.slots.filter((s) => s.kind === kind).sort((a, b) => a.number - b.number)
  const pool = h.champions
    .filter((c) => !c.picked.hidden && c.picked.x > 0)
    .sort((a, b) => b.picked.x - a.picked.x)
    .slice(0, 10)

  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        Won <Fg rate={record.games} /> · blue side <Fg rate={record.blue} /> · red side <Fg rate={record.red} /> · league blue side{' '}
        <Fg rate={record.league_blue} />
      </p>

      {verdicts.length > 0 && (
        <Section title="Plan for">
          <ol className="border-t border-border">
            {verdicts.map((v) => (
              <li key={v.lead} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">{v.lead}</b>
                {v.rest}
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section title="What repeats in their draft" sub="Their most common champion in each of their ban and pick slots">
        <Panel>
          {(['ban', 'pick'] as const).map((kind) => (
            <div key={kind} className="grid grid-cols-[56px_repeat(5,1fr)] gap-4 py-3 first:pt-0 last:pb-0 [&+&]:border-t [&+&]:border-border">
              <span className="self-center text-label text-faint">{kind === 'ban' ? 'Bans' : 'Picks'}</span>
              {slots(kind).map((s) => {
                const [top, ...rest] = s.champions
                return (
                  <div key={s.number} className="min-w-0">
                    <div className="xn mb-1.5 text-faint">
                      {kind === 'ban' ? 'Ban' : 'Pick'} {s.number}
                    </div>
                    {top && (
                      <div className="flex items-center gap-2.5">
                        <ChampionIcon name={top.champion} size={36} banned={kind === 'ban'} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{top.champion}</div>
                          <RateText rate={top.rate} />
                        </div>
                      </div>
                    )}
                    <div className="mt-2 flex gap-1">
                      {rest.slice(0, 3).map((c) => (
                        <ChampionIcon key={c.champion} name={c.champion} size={20} banned={kind === 'ban'} />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </Panel>
      </Section>

      <Section title="Champion pool" sub="Their most picked champions in this window">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Champion</th>
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 text-right font-medium">Picked</th>
              <th className="py-1.5 text-right font-medium">Won</th>
              <th className="py-1.5 text-right font-medium">Banned against them</th>
            </tr>
          </thead>
          <tbody>
            {pool.map((c) => (
              <PoolRow key={c.champion} c={c} />
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function PoolRow({ c }: { c: ChampionStat }) {
  const role = Object.entries(c.roles).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0]
  return (
    <tr className="h-9 border-b border-border hover:bg-accent">
      <td>
        <span className="flex items-center gap-2.5">
          <ChampionIcon name={c.champion} />
          {c.champion}
        </span>
      </td>
      <td className="text-muted-foreground capitalize">{role ?? '—'}</td>
      <td className="text-right">
        <RateBar rate={c.picked} />
        <RateText rate={c.picked} />
      </td>
      <td className="text-right">
        <RateText rate={c.won} />
      </td>
      <td className="text-right">
        <RateText rate={c.banned_against} />
      </td>
    </tr>
  )
}

/** A rate inside a muted sentence: the value in the text colour. */
function Fg({ rate }: { rate: Rate }) {
  return <RateText rate={rate} className="[&>span:first-child]:text-foreground" />
}
