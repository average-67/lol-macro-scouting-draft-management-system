import { createFileRoute } from '@tanstack/react-router'
import type { FirstClear, Jungle as JungleOut, ObjectivesOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, Note, Verdict } from '@/components/shared/layout'
import { StartMap } from '@/components/objectives/start-map'
import { BarList } from '@/components/shared/bars'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { TimelineStrip } from '@/components/viz/timeline-strip'
import { clearMarks } from '@/components/objectives/clear-marks'
import { cn } from '@/lib/utils'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { percentOf, solid } from '@/lib/stats/shapes'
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
        <>
          <Verdict
            line={
              j && solid(j.team)
                ? { lead: startsOn(j), rest: 'A record of past games, not a forecast.' }
                : undefined
            }
            empty="Too few games to say where their jungler starts."
          />
          <Bento page="jungle">
            <Tile id="start" span={6}>
              <Starts j={j} />
            </Tile>
            <Tile id="clears" span={6}>
              <FirstClears list={o.first_clears} />
            </Tile>
          </Bento>
        </>
      )}
    </>
  )
}

const EVEN = 10 // percentage points either side of half

function startsOn(j: JungleOut) {
  const top = percentOf(j.team)
  if (Math.abs(top - 50) < EVEN) return 'Their jungler starts on either half of the map.'
  return `Their jungler usually starts on the ${top > 50 ? 'top' : 'bottom'} half of the map.`
}

type FirstClearsProps = { list: ObjectivesOut['first_clears'] }

const SHOWN = 16 // four rows of four, as tall as the map beside it

function FirstClears({ list: all }: FirstClearsProps) {
  const list = all.filter((c) => c.median_s !== null).slice(0, SHOWN)
  return (
    <Block
      mark="jungle"
      title="How early is the first camp cleared?"
      lead="Further left: earlier."
      sub={`Median game clock of the first scuttle or grub kill, for the ${SHOWN} champions they play most in the jungle.`}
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
        { key: 'blue', label: 'League top half, blue side', rate: j.league.blue },
        { key: 'red', label: 'League top half, red side', rate: j.league.red },
      ]
    : []
  return (
    <Block
      mark="camp"
      title="Where does the jungler start?"
      lead="Brighter: they start there more often. The bars: the league on the top half."
      sub={`Games the jungler was on the top half at 1:35, out of games with a known start${j ? `, against ${j.split}` : ''}. Past games did not reliably predict later ones in our test: treat it as history.`}
    >
      {j && solid(j.team) ? (
        <div className="grid gap-5">
          <StartMap top={j.team} />
          <BarList unit="games" items={rows.filter((r) => r.rate.total > 0)} />
        </div>
      ) : (
        <Note>Too few games to say where their jungler starts.</Note>
      )}
    </Block>
  )
}
