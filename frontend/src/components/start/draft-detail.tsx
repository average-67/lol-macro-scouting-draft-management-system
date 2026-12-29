import type { ChampionStat, HabitsOut, Share as ShareValue } from '@/api/generated'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { ChampionIcon } from '../shared/champion-icon'
import { ChampionName } from '../shared/names'
import { useLinks } from '@/hooks/use-links'
import { Block, Grid2, Verdict } from '../shared/layout'
import { LaneLeaders } from '../shared/lane-leaders'
import { Share } from '../shared/share'
import { ShareBar } from '../shared/bars'
import { IconShares } from '../shared/icon-shares'
import { Table } from '@/components/ui/table'
import { championShare } from './champion-share'
import { HabitsExtra } from './habits-extra'
import { useTop } from '@/components/shared/use-top'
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
  const links = useLinks()
  return (
    <IconShares
      label="Champions they pick"
      items={pool.map((c) =>
        championShare({
          champion: c.champion,
          share: c.picked,
          league: c.league,
          how: 'picked',
          link: links.champion(c.champion),
        }),
      )}
    />
  )
}

function BanBars({ bans }: { bans: ChampionStat[] }) {
  const links = useLinks()
  return (
    <IconShares
      label="Champions they ban"
      items={bans.map((c) =>
        championShare({
          champion: c.champion,
          share: c.banned,
          how: 'banned',
          link: links.champion(c.champion),
        }),
      )}
    />
  )
}

function PoolTable({ pool }: { pool: ChampionStat[] }) {
  const { rows, toggle } = useTop('pool', pool)
  return (
    <Block
      className="mt-(--g) not-print:[contain-intrinsic-block-size:auto_537px]"
      mark="crown"
      title="How deep is their champion pool?"
      lead="Most picked first."
      sub="Answers lists who leads each lane at 15:00."
    >
      <Table label="Champion pool table" className="min-w-[640px]">
        <thead>
          <tr>
            <th>Champion</th>
            <th>Picked</th>
            <th>Won</th>
            <th>Banned against them</th>
            <th>Lane</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <PoolRow key={c.champion} c={c} />
          ))}
        </tbody>
      </Table>
      {toggle}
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
    >
      <td>
        <span className="flex items-center gap-2.5">
          <ChampionIcon name={c.champion} size={28} />
          <span className="font-medium">
            <ChampionName name={c.champion} />
          </span>
        </span>
      </td>
      <td>
        <ShareBar
          share={c.picked}
          league={c.league}
          className="mr-3 inline-block w-32 align-middle"
        />
        <Share share={c.picked} unit="games" percent />
      </td>
      <td>
        <Share share={c.won} unit="games" percent />
      </td>
      <td>
        <Share share={c.banned_against} unit="games" percent />
      </td>
      <td>
        <LaneLeaders champion={c.champion} label="Answers" />
      </td>
    </tr>
  )
}
