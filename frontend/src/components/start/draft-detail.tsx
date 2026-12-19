import type { ChampionStat, HabitsOut, Role } from '@/api/generated'
import { FilterBy } from '../filters/page-filters'
import { BarList } from '../shared/bars'
import { ChampionIcon } from '../shared/champion-icon'
import { Block, Grid2, KpiStrip } from '../shared/layout'
import { LaneLeaders } from '../shared/lane-leaders'
import { RateBar, RateText } from '../shared/rate'
import { Section } from '../shared/section'
import { Kpi, Limited, TableWrap } from '../shared/viz'
import { Held, HabitsExtra } from './habits-extra'
import { percent, solid } from '@/lib/stats/rate'

type RecordOut = HabitsOut['record']

function winEdge(record: RecordOut) {
  if (
    !solid(record.blue) ||
    !solid(record.red) ||
    Math.abs(percent(record.blue) - percent(record.red)) < 15
  )
    return undefined
  return percent(record.blue) > percent(record.red) ? 'blue' : 'red'
}

function RecordStrip({ h }: { h: HabitsOut }) {
  const { record } = h
  const ban = h.first_bans[0]
  const pick = h.first_picks[0]
  const edge = winEdge(record)
  return (
    <>
      {edge && (
        <p className="mt-4 font-semibold">
          They win more on {edge} side: blue <RateText rate={record.blue} />, red{' '}
          <RateText rate={record.red} />.
        </p>
      )}
      <KpiStrip>
        <Kpi label="Won" rate={record.games} />
        <Kpi
          label={
            <FilterBy param="side" value="blue" name="blue side">
              Won on blue side
            </FilterBy>
          }
          rate={record.blue}
          league={record.league_blue}
        />
        <Kpi
          label={
            <FilterBy param="side" value="red" name="red side">
              Won on red side
            </FilterBy>
          }
          rate={record.red}
        />
        {ban && <Kpi label={`First ban: ${ban.champion}`} rate={ban.rate} />}
        {pick && <Kpi label={`First pick: ${pick.champion}`} rate={pick.rate} />}
      </KpiStrip>
    </>
  )
}

function LeanBars({ pool }: { pool: ChampionStat[] }) {
  return (
    <BarList
      items={pool.slice(0, 8).map((c) => ({
        key: c.champion,
        label: c.champion,
        icon: <ChampionIcon name={c.champion} size={22} />,
        rate: c.picked,
        ref: c.league.n ? (100 * c.league.x) / c.league.n : undefined,
        sub: <PlayedBy c={c} />,
      }))}
    />
  )
}

function BanBars({ h }: { h: HabitsOut }) {
  return (
    <BarList
      tone="chart-3"
      items={h.champions
        .filter((c) => c.banned.x > 0)
        .sort((a, b) => b.banned.x - a.banned.x)
        .slice(0, 8)
        .map((c) => ({
          key: c.champion,
          label: c.champion,
          icon: <ChampionIcon name={c.champion} size={22} banned />,
          rate: c.banned,
        }))}
    />
  )
}

function PoolTable({ pool }: { pool: ChampionStat[] }) {
  return (
    <Section
      title="Champion pool"
      sub="Their most picked champions in this window; Answers lists who leads each lane at 15:00"
    >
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
  )
}

/** The rest of the habits answer, below the key calls: record, pick and ban bars, how they open, champion pool. Fearless lives on the Draft board. */
export function DraftDetail({ h }: { h: HabitsOut }) {
  const pool = h.champions.filter((c) => c.picked.x > 0).sort((a, b) => b.picked.x - a.picked.x)
  return (
    <>
      <RecordStrip h={h} />
      <Grid2>
        <Block
          title="Which champions do they lean on?"
          sub="Games picked out of their games; the tick is the league's pick rate"
        >
          <LeanBars pool={pool} />
        </Block>
        <Block title="Which champions do they ban?" sub="Games they banned it out of their games">
          <BanBars h={h} />
        </Block>
      </Grid2>
      <HabitsExtra h={h} />
      <PoolTable pool={pool} />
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
      {who}{' '}
      <span className="xn">
        {games}/{c.picked.x}
      </span>
    </span>
  )
}
