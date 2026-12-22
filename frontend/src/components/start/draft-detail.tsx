import type { ChampionStat, HabitsOut } from '@/api/generated'
import { FilterBy } from '../filters/page-filters'
import { ChampionIcon } from '../shared/champion-icon'
import { Block, Grid2, Verdict } from '../shared/layout'
import { LaneLeaders } from '../shared/lane-leaders'
import { Share } from '../shared/share'
import { Kpi, Limited, TableWrap, KpiStrip } from '../shared/viz'
import { IconTiles } from './icon-tiles'
import { HabitsExtra } from './habits-extra'
import { percent } from '@/lib/stats/count'
import { solid } from '@/lib/stats/shapes'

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
        <Verdict
          empty=""
          line={{
            lead: `They win more on ${edge} side.`,
            rest: (
              <>
                Blue <Share share={record.blue} unit="games" percent />, red{' '}
                <Share share={record.red} unit="games" percent />.
              </>
            ),
          }}
        />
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
    <IconTiles
      label="Champions they pick"
      items={pool.slice(0, 10).map((c) => ({
        champion: c.champion,
        share: c.picked,
        league: c.league,
        how: 'picked',
      }))}
    />
  )
}

function BanBars({ h }: { h: HabitsOut }) {
  return (
    <IconTiles
      label="Champions they ban"
      tone="bg-chart-2"
      items={h.champions
        .filter((c) => c.banned.count > 0)
        .sort((a, b) => b.banned.count - a.banned.count)
        .slice(0, 10)
        .map((c) => ({ champion: c.champion, share: c.banned, how: 'banned' }))}
    />
  )
}

function PoolTable({ pool }: { pool: ChampionStat[] }) {
  return (
    <Block
      className="mt-(--g)"
      mark="crown"
      title="Champion pool"
      sub="Their most picked champions in this window; Answers lists who leads each lane at 15:00"
    >
      <TableWrap>
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Champion</th>
              <th className="py-1.5 text-right font-medium">Picked</th>
              <th className="py-1.5 text-right font-medium">Won</th>
              <th className="py-1.5 text-right font-medium">Banned against them</th>
              <th className="py-1.5 text-right font-medium">Lane</th>
            </tr>
          </thead>
          <tbody>
            <Limited items={pool} cols={5}>
              {(c) => <PoolRow key={c.champion} c={c} />}
            </Limited>
          </tbody>
        </table>
      </TableWrap>
    </Block>
  )
}

/** The rest of the habits answer, below the key calls: record, pick and ban bars, how they open, champion pool. Fearless lives on the Draft board. */
export function DraftDetail({ h }: { h: HabitsOut }) {
  const pool = h.champions
    .filter((c) => c.picked.count > 0)
    .sort((a, b) => b.picked.count - a.picked.count)
  return (
    <>
      <RecordStrip h={h} />
      <Grid2>
        <Block
          mark="crown"
          title="Which champions do they lean on?"
          sub="Games picked out of their games; the tick is the league's pick rate"
        >
          <LeanBars pool={pool} />
        </Block>
        <Block
          mark="ban"
          title="Which champions do they ban?"
          sub="Games they banned it out of their games"
        >
          <BanBars h={h} />
        </Block>
      </Grid2>
      <HabitsExtra h={h} />
      <PoolTable pool={pool} />
    </>
  )
}

function PoolRow({ c }: { c: ChampionStat }) {
  return (
    <tr className="row-live h-11 border-b border-border">
      <td>
        <span className="flex items-center gap-2.5">
          <ChampionIcon name={c.champion} size={28} />
          <span className="font-medium">{c.champion}</span>
        </span>
      </td>
      <td className="text-right">
        <span className="mr-3 inline-block h-2 w-32 overflow-hidden rounded-[2px] bg-track align-middle">
          <span
            className="bar-fill block h-full bg-chart-1"
            style={{ width: `${percent(c.picked)}%` }}
          />
        </span>
        <Share share={c.picked} unit="games" percent />
      </td>
      <td className="text-right">
        <Share share={c.won} unit="games" percent />
      </td>
      <td className="text-right">
        <Share share={c.banned_against} unit="games" percent />
      </td>
      <td className="text-right">
        <LaneLeaders champion={c.champion} label="Answers" />
      </td>
    </tr>
  )
}
