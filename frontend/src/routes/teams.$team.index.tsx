import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useHabits, useHistory } from '@/api/generated'
import { HeadWinter } from '@/components/app/winter/scenes'
import { Form } from '@/components/dash/form'
import { LastMatches } from '@/components/dash/last-matches'
import { Panel } from '@/components/dash/panel'
import { Champions, Five, GoldAt15, Overview } from '@/components/dash/widgets'
import { PageFilters } from '@/components/filters/page-filters'
import { SeriesDetail } from '@/components/history/series-row'
import { Heading } from '@/components/page-head/heading'
import { Status } from '@/components/page-head/page-head'
import { DateText } from '@/components/shared/date-text'
import { TeamBadge } from '@/components/teams/team-badge'
import { buttonVariants } from '@/components/ui/button'
import { PickChip } from '@/components/shared/pick-chip'
import { Answer } from '@/components/start/answer'
import { HeldCalls } from '@/components/start/held-calls'
import { LeaguePresence } from '@/components/start/league-presence'
import { RepeatsList } from '@/components/start/repeats'
import { useStartSearch } from '@/components/start/start-blocks'
import { TargetBans } from '@/components/start/habits-extra'
import { DraftDetail } from '@/components/start/draft-detail'
import { useRouteTeam, useScouting, useTeamList } from '@/hooks/use-teams'
import { chooseTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const team = useRouteTeam() ?? ''
  const { window, side, game } = useStartSearch()
  const habits = useHabits(team, { window, side, game_number: game })
  const matches = ok(useHistory(team, { window, side }).data)?.matches ?? []
  const [open, setOpen] = useState<string>()
  const { team: own } = useScouting()
  const h = ok(habits.data)
  const teams = useTeamList()
  const name = teams.name(team)
  const series = matches.find((s) => s.key === open)
  const cut = { window: h?.window.key, side, game_number: game }
  return (
    <>
      <header data-page-head className="flex flex-wrap items-center gap-4">
        <TeamBadge slug={team} tag={own?.tag ?? team.slice(0, 3)} className="size-14" />
        <div className="min-w-0 max-sm:flex-1">
          <h1 className="text-[length:calc(35px*var(--fs,1))] leading-none font-bold break-words">
            <Heading key={name} text={`Scouting ${name}`} />
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            What to plan for, how often they win, and who wins it for them.
          </p>
        </div>
        <Form
          matches={matches}
          onOpen={setOpen}
          className="ml-auto max-lg:order-last max-lg:ml-0"
        />
        <Link
          {...chooseTarget()}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'touch' }),
            'max-lg:ml-auto max-sm:hidden',
          )}
        >
          Scout another team
        </Link>
      </header>
      <PageFilters keys={['window', 'side', 'game']} answer={h} />
      <Status pending={habits.isPending} res={habits.data} />
      {h && (
        <>
          <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
            <Answer team={team} window={h.window.key} />
            {matches.length > 0 && (
              <div className="relative md:col-span-2 xl:col-span-3 xl:col-start-10 xl:row-span-2 xl:row-start-1">
                <LastMatches matches={matches} open={open} onOpen={setOpen} className="h-full" />
                <HeadWinter />
              </div>
            )}
            <Overview h={h} team={team} side={side} className="md:col-span-2 xl:col-span-6" />
            <GoldAt15 team={team} cut={cut} className="md:col-span-2 xl:col-span-3" />
            {series && (
              <Panel
                title={`Against ${teams.name(series.opponent)}`}
                aside={<DateText date={series.date} />}
                className="md:col-span-2 xl:col-span-12"
              >
                <SeriesDetail s={series} team={team} />
              </Panel>
            )}
            <Champions h={h} team={team} className="md:col-span-2 xl:col-span-6" />
            <Five team={team} cut={cut} className="md:col-span-2 xl:col-span-6" />
          </div>
          <div className="mt-(--g) grid gap-(--g)">
            <PickChip />
            <HeldCalls team={team} window={h.window.key} cut={!!(side || game)} />
            <RepeatsList h={h} />
            <div className="grid grid-cols-[minmax(0,1fr)] gap-(--g) xl:grid-cols-[2fr_3fr]">
              <TargetBans h={h} />
              <LeaguePresence key={team} team={team} />
            </div>
          </div>
          <DraftDetail h={h} />
        </>
      )}
    </>
  )
}
