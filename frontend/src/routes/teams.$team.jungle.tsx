import { createFileRoute } from '@tanstack/react-router'
import type { FirstClear, Jungle as JungleOut, ObjectivesOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Block } from '@/components/shared/layout'
import { BarList } from '@/components/shared/bars'
import { Share } from '@/components/shared/share'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { HistoryPopover } from '@/components/shared/history-popover'
import { TimelineStrip } from '@/components/viz/timeline-strip'
import { clearMarks } from '@/components/objectives/clear-marks'
import { cn } from '@/lib/utils'
import { clock, gamesLabel } from '@/lib/text/format'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { percent } from '@/lib/stats/count'
import { solid } from '@/lib/stats/shapes'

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
      <PageHead fixed answer={j && { window: seasonOf(j.split), games: j.team.total }} />
      {j && (
        <p className="mt-3 text-label text-muted-foreground">
          Jungle starts are read per season, so the window filter does not apply to them; first
          clears follow the window.
        </p>
      )}
      <Status pending={q.isPending} res={q.data} />
      {o &&
        (j ? (
          <Body j={j} />
        ) : (
          <p className="mt-4 text-muted-foreground">
            Too few games to say where their jungler starts.
          </p>
        ))}
      {o && <FirstClears list={o.first_clears} window={o.window.key} />}
    </>
  )
}

type FirstClearsProps = { list: ObjectivesOut['first_clears']; window: string }

function FirstClears({ list, window }: FirstClearsProps) {
  return (
    <Block
      className="mt-(--g)"
      title="How early does the jungler clear his first camp?"
      sub="Median game clock of the first scuttle or grub kill, per jungle champion"
    >
      {list.length === 0 ? (
        <p className="text-muted-foreground">No jungle clears recorded in this window.</p>
      ) : (
        <>
          <TimelineStrip marks={clearMarks(list)} />
          <ul className="mt-3 divide-y divide-border">
            {list.map((c) => (
              <ClearRow key={c.champion} c={c} window={window} />
            ))}
          </ul>
        </>
      )}
    </Block>
  )
}

function ClearRow({ c, window }: { c: FirstClear; window: string }) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 py-2 first:pt-0 last:pb-0',
        c.games < 8 && 'text-faint',
      )}
    >
      <ChampionIcon name={c.champion} size={22} />
      <span className="font-medium">{c.champion}</span>
      <span className="ml-auto">{c.median_s === null ? 'too few games' : clock(c.median_s)}</span>
      <HistoryPopover
        title={`First clears on ${c.champion}`}
        extra={{ champion: c.champion, how: 'first_clear', window }}
      >
        <span className="xn">{gamesLabel(c.games)}</span>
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
        <Kpi label="League, blue side" rate={j.league.blue} />
        <Kpi label="League, red side" rate={j.league.red} />
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Read against {j.split}, jungler position at 1:35</p>

      <Block
        className="mt-(--g)"
        title="Where does the jungler start?"
        sub="Games the jungler was on the top half at 1:35, out of games with a known start"
      >
        <BarList unit="games" items={rows} />
      </Block>
    </>
  )
}
