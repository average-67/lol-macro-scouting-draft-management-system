import { createFileRoute } from '@tanstack/react-router'
import type { FirstClear, Jungle as JungleOut, ObjectivesOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, Note } from '@/components/shared/layout'
import { Ring } from '@/components/shared/plots'
import { BarList } from '@/components/shared/bars'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { TimelineStrip } from '@/components/viz/timeline-strip'
import { clearMarks } from '@/components/objectives/clear-marks'
import { cn } from '@/lib/utils'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { solid } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'

export const Route = createFileRoute('/teams/$team/jungle')({
  validateSearch: pageSearch(...PAGE_KEYS.jungle),
  component: Jungle,
})

function Jungle() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  const j = o?.jungle ?? undefined
  return (
    <>
      <PageHead
        sub={`First clears follow the window; jungle starts are read per season${j ? `, here ${j.split.slice(-4)}` : ''}.`}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && (
        <Bento page="jungle">
          <Tile id="start" span={5}>
            <Starts j={j} />
          </Tile>
          <Tile id="clears" span={7}>
            <FirstClears list={o.first_clears} />
          </Tile>
        </Bento>
      )}
    </>
  )
}

type FirstClearsProps = { list: ObjectivesOut['first_clears'] }

function FirstClears({ list }: FirstClearsProps) {
  return (
    <Block
      mark="jungle"
      title="How early is the first camp cleared?"
      lead="Further left: earlier."
      sub="Median game clock of the first scuttle or grub kill, per jungle champion."
    >
      {list.length === 0 ? (
        <Note>No jungle clears recorded in this window.</Note>
      ) : (
        <>
          <TimelineStrip marks={clearMarks(list)} />
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
            {list.map((c) => (
              <ClearTile key={c.champion} c={c} />
            ))}
          </ul>
        </>
      )}
    </Block>
  )
}

function ClearTile({ c }: { c: FirstClear }) {
  return (
    <li
      data-tip={tip(
        `First camp on ${c.champion}: ${c.median_s === null ? 'no clock' : clock(c.median_s)}`,
        `Median of ${unitCount(c.games)}`,
        c.games < 8 && 'Few games: no verdict',
      )}
      className={cn(
        'row-live grid justify-items-center gap-1 rounded-md bg-raised p-2',
        c.games < 8 && 'text-faint',
      )}
    >
      <ChampionIcon name={c.champion} size={44} quiet={c.median_s === null} />
      <span className="font-label font-bold">{c.median_s === null ? '—' : clock(c.median_s)}</span>
      <span className="xn">{unitCount(c.games)}</span>
    </li>
  )
}

function Starts({ j }: { j?: JungleOut }) {
  const rows = j
    ? [
        { key: 'blue', label: 'League, blue side', rate: j.league.blue },
        { key: 'red', label: 'League, red side', rate: j.league.red },
      ]
    : []
  return (
    <Block
      mark="camp"
      title="Where does the jungler start?"
      lead="The ring: how often they start on the top half of the map. The bars: the league."
      sub={`Games the jungler was on the top half at 1:35, out of games with a known start${j ? `, against ${j.split}` : ''}. Past games did not reliably predict later ones in our test: treat it as history.`}
    >
      {j && solid(j.team) ? (
        <div className="flex h-full flex-wrap content-center items-center justify-center gap-6">
          <Ring share={j.team} label="Top half first" unit="games" />
          <div className="min-w-0 flex-1 basis-60">
            <BarList unit="games" items={rows.filter((r) => r.rate.total > 0)} />
          </div>
        </div>
      ) : (
        <Note>Too few games to say where their jungler starts.</Note>
      )}
    </Block>
  )
}
