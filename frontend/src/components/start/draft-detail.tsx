import type { ChampionStat, HabitsOut, HistoryParams, Share as ShareValue } from '@/api/generated'
import { HistoryPopover } from '@/components/shared/history-popover'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { ChampionIcon } from '../shared/champion-icon'
import { Block, Grid2, Verdict } from '../shared/layout'
import { LaneLeaders } from '../shared/lane-leaders'
import { Share } from '../shared/share'
import { Limited, TableWrap } from '../shared/viz'
import { IconTiles } from './icon-tiles'
import { HabitsExtra } from './habits-extra'
import { topRepeats } from '@/lib/draft/repeats'
import { shareText } from '@/lib/stats/shapes'
import { solid, percent } from '@/lib/stats/shapes'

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
  const edge = winEdge(record)
  if (!edge) return null
  return (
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
  )
}

/** Their most frequent first ban or first pick, as the line under a card's title. */
function firstCall(what: string, list: { champion: string; rate: ShareValue }[]) {
  const [top] = list
  return top && `First ${what} most often: ${top.champion}, ${shareText(top.rate)}.`
}

const unrepeated = (h: HabitsOut, kind: 'pick' | 'ban', list: ChampionStat[]) => {
  const top = new Set(topRepeats(h, kind).map((r) => r.champion))
  return list.slice(0, 10).filter((c) => !top.has(c.champion))
}

function LeanBars({ pool }: { pool: ChampionStat[] }) {
  return (
    <IconTiles
      label="Champions they pick"
      items={pool.map((c) => ({
        champion: c.champion,
        share: c.picked,
        league: c.league,
        how: 'picked',
      }))}
    />
  )
}

function BanBars({ bans }: { bans: ChampionStat[] }) {
  return (
    <IconTiles
      label="Champions they ban"
      tone="bg-chart-2"
      items={bans.map((c) => ({ champion: c.champion, share: c.banned, how: 'banned' }))}
    />
  )
}

function PoolTable({ pool }: { pool: ChampionStat[] }) {
  return (
    <Block
      className="mt-(--g)"
      mark="crown"
      title="How deep is their champion pool?"
      lead="Most picked first. Click a count to see the games."
      sub="Answers lists who leads each lane at 15:00."
    >
      <TableWrap label="Champion pool table">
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
  const leans = unrepeated(h, 'pick', pool)
  const bans = unrepeated(
    h,
    'ban',
    h.champions.filter((c) => c.banned.count > 0).sort((a, b) => b.banned.count - a.banned.count),
  )
  const other = h.repeats.length > 0 ? 'other ' : ''
  return (
    <>
      <RecordStrip h={h} />
      <Grid2>
        {leans.length > 0 && (
          <Block
            mark="crown"
            title={`Which ${other}champions do they lean on?`}
            lead={
              firstCall('pick', h.first_picks) ??
              'Bar past the line: picked more than in the league.'
            }
            sub="Games they picked it, out of their games."
          >
            <LeanBars pool={leans} />
          </Block>
        )}
        {bans.length > 0 && (
          <Block
            mark="ban"
            title={`Which ${other}champions do they ban?`}
            lead={firstCall('ban', h.first_bans) ?? 'Longer bar: banned in more of their games.'}
            sub="Games they banned it, out of their games."
          >
            <BanBars bans={bans} />
          </Block>
        )}
      </Grid2>
      <HabitsExtra h={h} />
      <PoolTable pool={pool} />
    </>
  )
}

type PoolCountProps = { c: ChampionStat; share: ShareValue; title: string } & Pick<
  HistoryParams,
  'how' | 'result'
>

const PoolCount = ({ c, share, title, how, result }: PoolCountProps) =>
  share.count === 0 ? (
    <Share share={share} unit="games" percent />
  ) : (
    <HistoryPopover
      title={`${title} ${c.champion}`}
      extra={{ champion: c.champion, how, ...(result && { result }) }}
    >
      <Share share={share} unit="games" percent />
    </HistoryPopover>
  )

function PoolRow({ c }: { c: ChampionStat }) {
  return (
    <tr
      data-tip={tip(
        c.champion,
        `Picked: ${gamesLine(c.picked)}`,
        againstLine(c.picked, c.league),
        `Won: ${gamesLine(c.won)}`,
        `Banned against them: ${gamesLine(c.banned_against)}`,
      )}
      className="row-live h-11 border-b border-border"
    >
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
        <PoolCount c={c} share={c.picked} title="Games picked" how="picked" />
      </td>
      <td className="text-right">
        <PoolCount c={c} share={c.won} title="Games won with" how="picked" result="won" />
      </td>
      <td className="text-right">
        <PoolCount
          c={c}
          share={c.banned_against}
          title="Games banned against them:"
          how="banned_against"
        />
      </td>
      <td className="text-right">
        <LaneLeaders champion={c.champion} label="Answers" />
      </td>
    </tr>
  )
}
