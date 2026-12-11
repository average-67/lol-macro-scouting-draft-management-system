import { createFileRoute } from '@tanstack/react-router'
import type { ChampionCount, SheetOut } from '@/api/generated'
import { useSheet } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { Bans } from '@/components/scout/champion-lists'
import { OpponentSelect } from '@/components/scout/opponent-select'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { BarRows, Kpi, KpiStrip, TableWrap, VerdictBand } from '@/components/scout/viz'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { solid } from '@/lib/rate'

export const Route = createFileRoute('/brief')({ component: Brief })

function Brief() {
  const { team, window, opponent } = Route.useSearch()
  const q = useSheet(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const pdf = `/api/teams/${team}/sheet.pdf?${new URLSearchParams({ opponent: opponent ?? '', ...(window ? { window } : {}) })}`
  return (
    <>
      <PageHead>
        <OpponentSelect />
        {opponent && (
          <>
            <a href={pdf} className="rounded-md bg-primary px-3 py-1 text-label text-primary-foreground" target="_blank" rel="noreferrer">
              Open the PDF
            </a>
            <button type="button" className="rounded-md border border-input px-3 py-1 text-label row-live" onClick={() => globalThis.print()}>
              Print
            </button>
          </>
        )}
      </PageHead>
      <LolFilters kinds={['window']} />
      {!opponent && <p className="mt-10 text-muted-foreground">Pick the team you meet to build the brief for the desk.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />}
      {s && <Body s={s} />}
    </>
  )
}

function Body({ s }: { s: SheetOut }) {
  const roles = Object.entries(s.priority_by_role)
  const ban = s.first_bans[0]
  const pick = s.first_picks[0]
  const aimed = s.bans_on_us[0]
  const items: { lead: string; rest?: React.ReactNode }[] = []
  if (ban && solid(ban.rate)) items.push({ lead: `Plan around ${ban.champion}.`, rest: <>Their most common first-phase ban: <RateText rate={ban.rate} />.</> })
  if (pick && solid(pick.rate)) items.push({ lead: `Expect ${pick.champion} first.`, rest: <>Their first pick of the game: <RateText rate={pick.rate} />.</> })
  if (aimed && solid(aimed.rate)) items.push({ lead: `${aimed.champion} gets banned against them.`, rest: <>In past meetings with this opponent: <RateText rate={aimed.rate} />.</> })
  const bars = (rows: ChampionCount[], banned?: boolean) =>
    rows.map((c) => ({ key: c.champion, label: (<><ChampionIcon name={c.champion} size={22} banned={banned} />{c.champion}</>), rate: c.rate }))
  return (
    <>
      <VerdictBand kicker="Brief for the desk" items={items.slice(0, 3)} empty="No habit stands out: their first picks and bans are spread out." />
      <KpiStrip>
        {ban && <Kpi label={`First ban: ${ban.champion}`} rate={ban.rate} />}
        {pick && <Kpi label={`First pick: ${pick.champion}`} rate={pick.rate} />}
        {aimed && <Kpi label={`Banned against them: ${aimed.champion}`} rate={aimed.rate} />}
        {s.first_bans[1] && <Kpi label={`First ban: ${s.first_bans[1].champion}`} rate={s.first_bans[1].rate} />}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">One page to keep on the desk during the draft. The PDF holds the same numbers.</p>

      <Grid2>
        <Card title="What do they ban first?" sub="Their first ban phase: games out of their games">
          <BarRows items={bars(s.first_bans, true)} tone="chart-3" />
        </Card>
        <Card title="What do they pick first?" sub="Their first pick of the game: games out of their games">
          <BarRows items={bars(s.first_picks)} />
        </Card>
        <Card title="What gets banned against them?" sub="History in this window with this opponent, the rate against every other opponent beside it">
          {s.bans_on_us.length === 0 ? <p className="text-muted-foreground">Under 2 meetings in this window.</p> : <Bans title="Banned against them" bans={s.bans_on_us} />}
        </Card>
        <Card title="Who plays what by role?" sub="Most picked by role: games picked out of their games in this window">
          <ul className="space-y-3">
            {roles.map(([role, rows]) => (
              <li key={role} className="grid grid-cols-[5rem_1fr] gap-2">
                <span className="text-muted-foreground capitalize">{role}</span>
                <ul className="flex flex-wrap gap-x-5 gap-y-1">
                  {(rows ?? []).map((c) => (
                    <li key={c.champion} className="flex items-center gap-1.5">
                      <ChampionIcon name={c.champion} size={20} />
                      {c.champion} <RateText rate={c.rate} compact />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Card>
      </Grid2>

      <div className="print-break" />
      <Section title="Lineup and pools" sub="Games on each champion out of the player's games in this window">
        <TableWrap>
          <table className="w-full min-w-[520px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Role</th>
                <th className="py-1.5 font-medium">Player</th>
                <th className="py-1.5 font-medium">Most played</th>
              </tr>
            </thead>
            <tbody>
              {s.players.map((p) => (
                <tr key={p.name} className="border-b border-border align-top">
                  <td className="py-2 text-muted-foreground capitalize">{p.role ?? '—'}</td>
                  <td className="py-2 font-medium">
                    {p.name}
                    <span className="block text-label font-normal text-faint">{p.thin ? 'few games: most picks outside this pool' : ''}</span>
                  </td>
                  <td className="py-2">
                    <ul className="flex flex-wrap gap-x-5 gap-y-1">
                      {p.champions
                        .filter((c) => !c.games.hidden && c.games.x > 0)
                        .slice(0, 5)
                        .map((c) => (
                          <li key={c.champion} className="flex items-center gap-1.5">
                            <ChampionIcon name={c.champion} size={20} />
                            {c.champion} <RateText rate={c.games} compact />
                          </li>
                        ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section title="Fearless: main champions by game" sub="Picked or banned in that game of a series, out of their games where it was still open">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {s.fearless_tracker.map((g) => (
            <div key={g.game_number}>
              <h3 className="mb-1 text-label text-muted-foreground">Game {g.game_number}</h3>
              <ul className="border-t border-border">
                {g.champions.map((c) => (
                  <li key={c.champion} className="flex h-9 items-center justify-between gap-1 border-b border-border">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <ChampionIcon name={c.champion} size={20} />
                      <span className="truncate">{c.champion}</span>
                    </span>
                    <RateText rate={c.rate} compact />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </>
  )
}
