import { createFileRoute } from '@tanstack/react-router'
import type { FirstClear, Jungle as JungleOut, ObjectivesOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Verdict, Block, Note } from '@/components/shared/layout'
import { Against } from '@/components/shared/row'
import { TimeDots } from '@/components/shared/time-dots'
import { useTop } from '@/components/shared/use-top'
import { useLinks } from '@/hooks/use-links'
import { useTeamName } from '@/hooks/use-teams'
import type { Go } from '@/lib/nav/go'
import { BarList } from '@/components/shared/bars'
import { Share } from '@/components/shared/share'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { clock } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, solid, percent } from '@/lib/stats/shapes'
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
      {o &&
        (j ? <Body j={j} /> : <Verdict empty="Too few games to say where their jungler starts." />)}
      {o && <FirstClears list={o.first_clears} />}
    </>
  )
}

type FirstClearsProps = { list: ObjectivesOut['first_clears'] }

const MARKS = [{ key: 'team', name: 'First clear', look: 'bg-bar' }]

const isFew = (c: FirstClear) => c.games < GREY_UNDER

function clearRow(c: FirstClear, link: Go) {
  const time = c.median_s === null ? '—' : clock(c.median_s)
  return {
    key: c.champion,
    link,
    label: <span className="font-medium">{c.champion}</span>,
    icon: <ChampionIcon name={c.champion} size={32} quiet={c.median_s === null} />,
    value: (
      <Against
        text={<span className="font-medium">{time}</span>}
        sample={unitCount(c.games)}
        few={isFew(c)}
      />
    ),
    dots: [{ key: 'team', seconds: c.median_s }],
    few: isFew(c),
    tip: tip(
      `First camp on ${c.champion}: ${c.median_s === null ? 'no clock' : time}`,
      `Median of ${unitCount(c.games)}`,
      isFew(c) && 'Few games: no verdict',
    ),
  }
}

type ClearsProps = { list: FirstClear[] }

function Clears({ list }: ClearsProps) {
  const links = useLinks()
  const { rows, toggle } = useTop('first clears', list)
  if (list.length === 0) return <Note>No jungle clears recorded in this window.</Note>
  return (
    <>
      <TimeDots
        label="First camp clear by champion"
        few="games"
        format={clock}
        marks={MARKS}
        rows={rows.map((c) => clearRow(c, links.champion(c.champion)))}
      />
      {toggle}
    </>
  )
}

function FirstClears({ list }: FirstClearsProps) {
  return (
    <Block
      className="mt-(--g)"
      mark="camp"
      title="How early does the jungler clear his first camp?"
      lead="Further left: earlier."
      sub="Median game clock of the first scuttle or grub kill, per jungle champion."
    >
      <Clears list={list} />
    </Block>
  )
}

function Body({ j }: { j: JungleOut }) {
  const team = useTeamName()
  const rows = [
    { key: 'team', label: team, rate: j.team },
    { key: 'blue', label: 'League, blue side', rate: j.league.blue },
    { key: 'red', label: 'League, red side', rate: j.league.red },
  ]
  return (
    <>
      <Verdict
        line={
          solid(j.team)
            ? {
                lead: `Their jungler started on the top half in ${percent(j.team)}% of games.`,
                rest: (
                  <>
                    Top-half starts: <Share share={j.team} unit="games" percent />. Past games did
                    not reliably predict later ones in our test, so treat it as history.
                  </>
                ),
              }
            : undefined
        }
        empty="Too few games to say where their jungler starts."
      />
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
