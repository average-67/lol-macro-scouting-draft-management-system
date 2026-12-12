import { FilterBy } from './lol-filters'
import type { ChampionStat, DraftHabitsOut, FearlessOut, Role } from '@/api/generated'
import { ChampionIcon } from './champion-icon'
import { Held, HabitsExtra } from './habits-extra'
import { LaneLeaders } from './lane-leaders'
import { RateBar, RateText } from './rate'
import { Card, Grid2, Panel, Section } from './section'
import { percent, solid } from '@/lib/rate'
import { BarRows, HeatCell, HeatLegend, Kpi, KpiStrip, Limited, TableWrap } from './viz'

/** The rest of the draft-habits answer, below the key calls: record, pick and ban bars, slot by slot, how they open, champion pool. */
export function DraftDetail({ h, fearless }: { h: DraftHabitsOut; fearless?: FearlessOut }) {
  const { record } = h
  const ban = h.first_bans[0]
  const pick = h.first_picks[0]
  const slots = (kind: 'ban' | 'pick') => h.slots.filter((s) => s.kind === kind).sort((a, b) => a.number - b.number)
  const pool = h.champions
    .filter((c) => !c.picked.hidden && c.picked.x > 0)
    .sort((a, b) => b.picked.x - a.picked.x)

  const pickBars = pool
    .slice(0, 8)
    .map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} />{c.champion}</>, rate: c.picked, league: c.league_picked.n ? (100 * c.league_picked.x) / c.league_picked.n : undefined, sub: <PlayedBy c={c} /> }))
  const banBars = h.champions
    .filter((c) => !c.banned.hidden && c.banned.x > 0)
    .sort((a, b) => b.banned.x - a.banned.x)
    .slice(0, 8)
    .map((c) => ({ key: c.champion, label: <><ChampionIcon name={c.champion} size={22} banned />{c.champion}</>, rate: c.banned }))

  const edge = solid(record.blue) && solid(record.red) && Math.abs(percent(record.blue) - percent(record.red)) >= 15 ? (percent(record.blue) > percent(record.red) ? 'blue' : 'red') : undefined
  return (
    <>
      {edge && <p className="mt-4 font-semibold">They win more on {edge} side: blue <RateText rate={record.blue} />, red <RateText rate={record.red} />.</p>}
      <KpiStrip>
        <Kpi label="Won" rate={record.games} />
        <Kpi label={<FilterBy param="side" value="blue" name="blue side">Won on blue side</FilterBy>} rate={record.blue} league={record.league_blue} />
        <Kpi label={<FilterBy param="side" value="red" name="red side">Won on red side</FilterBy>} rate={record.red} />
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
          <div className="overflow-x-auto">
          {(['ban', 'pick'] as const).map((kind) => (
            <div key={kind} className="grid min-w-[680px] grid-cols-[56px_repeat(5,1fr)] gap-4 py-3 first:pt-0 last:pb-0 [&+&]:border-t [&+&]:border-border">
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
          </div>
        </Panel>
      </Section>

      <HabitsExtra h={h} />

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
      {fearless && fearless.champions.length > 0 && (
        <Section title="How their draft shifts in Fearless" sub="Picked or banned in each game of a series, out of their games where it was still open">
          <TableWrap>
          <table className="w-full min-w-[520px] border-separate border-spacing-0">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Champion</th>
                {[1, 2, 3, 4, 5].map((g) => (
                  <th key={g} className="w-[14%] py-1.5 text-center font-medium">
                    <FilterBy param="game" value={g} name={`game ${g} of a series`}>
                      Game {g}
                    </FilterBy>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Limited items={fearless.champions} cols={6}>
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
        <span className="ml-2">
          <Held c={c} />
        </span>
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

/** Who plays it: the player with most games on it, out of the games they picked it. */
function PlayedBy({ c }: { c: ChampionStat }) {
  const [who, games] = Object.entries(c.played_by)[0] ?? []
  if (!who) return null
  return (
    <span className="block text-caption text-faint">
      {who} <span className="xn">{games}/{c.picked.x}</span>
    </span>
  )
}
