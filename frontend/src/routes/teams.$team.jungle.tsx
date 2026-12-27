import { createFileRoute } from '@tanstack/react-router'
import type { FirstClear, Jungle as JungleOut, ObjectivesOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Verdict, Block } from '@/components/shared/layout'
import { BarList } from '@/components/shared/bars'
import { Share } from '@/components/shared/share'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { HistoryPopover } from '@/components/shared/history-popover'
import { TimelineStrip } from '@/components/viz/timeline-strip'
import { clearMarks } from '@/components/objectives/clear-marks'
import { cn } from '@/lib/utils'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { solid, percent } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'

export const Route = createFileRoute('/teams/$team/jungle')({
  validateSearch: pageSearch(...PAGE_KEYS.jungle),
  component: Jungle,
})

const seasonOf = (split: string) => split.match(/\d{4}$/)?.[0] ?? 'all'

function Jungle() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  const j = o?.jungle ?? undefined
  return (
    <>
      <PageHead
        fixed
        answer={j && { window: seasonOf(j.split), games: j.team.total }}
        sub="Jungle starts are read per season; first clears follow the window."
      />
      <Status pending={q.isPending} res={q.data} />
      {o &&
        (j ? <Body j={j} /> : <Verdict empty="Too few games to say where their jungler starts." />)}
      {o && <FirstClears list={o.first_clears} window={o.window.key} />}
    </>
  )
}

type FirstClearsProps = { list: ObjectivesOut['first_clears']; window: string }

function FirstClears({ list, window }: FirstClearsProps) {
  return (
    <Block
      className="mt-(--g)"
      mark="camp"
      title="How early does the jungler clear his first camp?"
      lead="Further left: earlier. Click a count to see the games."
      sub="Median game clock of the first scuttle or grub kill, per jungle champion."
    >
      {list.length === 0 ? (
        <p className="text-muted-foreground">No jungle clears recorded in this window.</p>
      ) : (
        <>
          <TimelineStrip marks={clearMarks(list)} />
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
            {list.map((c) => (
              <ClearTile key={c.champion} c={c} window={window} />
            ))}
          </ul>
        </>
      )}
    </Block>
  )
}

function ClearTile({ c, window }: { c: FirstClear; window: string }) {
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
      <HistoryPopover
        title={`First clears on ${c.champion}`}
        extra={{ champion: c.champion, how: 'first_clear', window }}
      >
        <span className="xn">{unitCount(c.games)}</span>
      </HistoryPopover>
    </li>
  )
}

function Body({ j }: { j: JungleOut }) {
  const rows = [
    { key: 'team', label: 'Them', rate: j.team },
    { key: 'blue', label: 'League, blue side', rate: j.league.blue },
    { key: 'red', label: 'League, red side', rate: j.league.red },
  ]
  return (
    <>
      <VerdictLines
        lines={
          solid(j.team)
            ? [
                {
                  lead: `Their jungler started on the top half in ${percent(j.team)}% of games.`,
                  rest: (
                    <>
                      Top-half starts: <Share share={j.team} unit="games" percent />. Past games did
                      not reliably predict later ones in our test, so treat it as history.
                    </>
                  ),
                },
              ]
            : []
        }
        empty="Too few games to say where their jungler starts."
      />
      <KpiStrip>
        <Kpi label="Their jungler starts top half" rate={j.team} />
        {j.league.blue.total > 0 && <Kpi label="League, blue side" rate={j.league.blue} />}
        {j.league.red.total > 0 && <Kpi label="League, red side" rate={j.league.red} />}
      </KpiStrip>
      <Block
        className="mt-(--g)"
        mark="camp"
        title="Where does the jungler start?"
        lead="Longer bar: more starts on the top half of the map."
        sub={`Games the jungler was on the top half at 1:35, out of games with a known start, against ${j.split}.`}
      >
        <BarList unit="games" items={rows.filter((r) => r.rate.total > 0)} />
      </Block>
    </>
  )
}
