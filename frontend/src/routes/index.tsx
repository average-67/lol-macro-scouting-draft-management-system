import { createFileRoute } from '@tanstack/react-router'
import type { ChampionStat, DraftHabitsOut, Rate, Role } from '@/api/generated'
import { useDraftHabits, useFearless } from '@/api/generated'
import { ChampionIcon, SplashImage } from '@/components/scout/champion-icon'
import { LaneLeaders } from '@/components/scout/lane-leaders'
import { RateBar, RateText } from '@/components/scout/rate'
import { Card, Grid2, Panel, Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { BarRows, HeatCell, HeatLegend, Kpi, KpiStrip, Limited, TableWrap, VerdictBand } from '@/components/scout/viz'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/')({ component: DraftHabits })

function DraftHabits() {
  const { team, window } = Route.useSearch()
  const habits = useDraftHabits(team, { window })
  const fearless = useFearless(team, { window })
  const h = habits.data?.status === 200 ? habits.data.data : undefined
  return (
    <>
      <PageHead games={h?.games} />
      <Status pending={habits.isPending} status={habits.data?.status} code={habits.data && habits.data.status !== 200 ? habits.data.data.code : undefined} />
      {h && <Body habits={h} />}
      {fearless.data?.status === 200 && fearless.data.data.champions.length > 0 && (
        <Section title="How their draft shifts in Fearless" sub="Picked or banned in each game of a series, out of their games where it was still open">
          <TableWrap>
          <table className="w-full min-w-[520px] border-separate border-spacing-0">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Champion</th>
                {[1, 2, 3, 4, 5].map((g) => (
                  <th key={g} className="w-[14%] py-1.5 text-center font-medium">
                    Game {g}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Limited items={fearless.data.data.champions} cols={6}>
                {(row) => (
                <tr key={row.champion}>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <ChampionIcon name={row.champion} />
                      {row.champion}
                    </span>
                  </td>
                  {row.team.map((r, i) => (
                    <HeatCell key={i} rate={r} />
                  ))}
                </tr>
                )}
              </Limited>
            </tbody>
          </table>
          </TableWrap>
          <HeatLegend />
        </Section>
      )}
    </>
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

  const pickBars = h.champions
    .filter((c) => !c.picked.hidden && c.picked.x > 0)
    .sort((a, b) => b.picked.x - a.picked.x)
    .slice(0, 8)
    .map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} />{c.champion}</>, rate: c.picked, league: c.league_picked.n ? (100 * c.league_picked.x) / c.league_picked.n : undefined }))
  const banBars = h.champions
    .filter((c) => !c.banned.hidden && c.banned.x > 0)
    .sort((a, b) => b.banned.x - a.banned.x)
    .slice(0, 8)
    .map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} banned />{c.champion}</>, rate: c.banned }))

  return (
    <>
      <VerdictBand
        kicker="Plan for"
        items={verdicts}
        empty="No habit stands out: their draft is spread out in this window."
        image={<SplashImage name={ban?.champion ?? pick?.champion ?? ''} />}
      />
      <KpiStrip>
        <Kpi label="Won" rate={record.games} />
        <Kpi label="Won on blue side" rate={record.blue} league={record.league_blue} />
        <Kpi label="Won on red side" rate={record.red} />
        {ban && <Kpi label={`First ban: ${ban.champion}`} rate={ban.rate} />}
        {pick && <Kpi label={`First pick: ${pick.champion}`} rate={pick.rate} />}
      </KpiStrip>

      <Grid2>
        <Card title="Which champions do they lean on?" sub="Games picked out of their games; the tick is the league's pick rate">
          <BarRows items={pickBars} />
        </Card>
        <Card title="Which champions do they ban?" sub="Games they banned it out of their games">
          <BarRows items={banBars} tone="chart-3" />
        </Card>
      </Grid2>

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

      <Section title="Champion pool" sub="Their most picked champions in this window; Answers lists who leads each lane at 15:00">
        <TableWrap>
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Champion</th>
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 text-right font-medium">Picked</th>
              <th className="py-1.5 text-right font-medium">Won</th>
              <th className="py-1.5 text-right font-medium">Banned against them</th>
              <th className="py-1.5 text-right font-medium">Lane</th>
            </tr>
          </thead>
          <tbody>
            <Limited items={pool} cols={6}>
              {(c) => <PoolRow key={c.champion} c={c} />}
            </Limited>
          </tbody>
        </table>
        </TableWrap>
      </Section>
    </>
  )
}

function PoolRow({ c }: { c: ChampionStat }) {
  const role = Object.entries(c.roles).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0]
  return (
    <tr className="row-live h-11 border-b border-border">
      <td>
        <span className="flex items-center gap-2.5">
          <ChampionIcon name={c.champion} size={28} />
          <span className="font-medium">{c.champion}</span>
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
      <td className="text-right">
        <LaneLeaders champion={c.champion} role={role as Role | undefined} label="Answers" />
      </td>
    </tr>
  )
}
