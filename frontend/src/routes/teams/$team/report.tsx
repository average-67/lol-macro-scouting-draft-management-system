import { createFileRoute } from '@tanstack/react-router'
import { useFilterValues, useSheet } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet/sheet'
import { SheetThemePicker } from '@/components/report/sheet/sheet-theme'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { useOpponentOff } from '@/hooks/address/page-scope'
import { useTeamList } from '@/hooks/data/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { windowLabel } from '@/lib/nav/window'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch(...PAGE_KEYS.report),
  component: Brief,
})

function Brief() {
  const off = useOpponentOff('all')
  const { team } = Route.useParams()
  const { window, vs: opponent } = Route.useSearch()
  const { name } = useTeamList()
  const filters = useFilterValues(team)
  const fd = filters.data?.status === 200 ? filters.data.data : undefined
  const q = useSheet(
    team,
    { opponent: opponent ?? '', window: window ?? 'all' },
    { query: { enabled: !!opponent } },
  )
  const s = q.data?.status === 200 ? q.data.data : undefined
  const named = useReportMeta(team, opponent, window, fd)
  const meta = s ? { ...named, window: windowLabel(s.window) } : named
  return (
    <>
      <PageHead
        title={opponent ? `${name(team)} vs ${name(opponent)}` : undefined}
        answer={s}
        filters={opponent ? ['window'] : undefined}
        sub="Everything for the match on one sheet: edit it, print it, take it to the room."
      >
        {opponent && (
          <>
            <ReportActions ready={!!s} />
            <span className="no-print">
              <SheetThemePicker />
            </span>
          </>
        )}
      </PageHead>
      {!opponent && <NeedOpponent off={off} verified={!!off} />}
      {opponent && <Status pending={q.isPending} res={q.data} />}
      {s && opponent && <Sheet s={s} meta={meta} team={team} opponent={opponent} window={window} />}
    </>
  )
}
