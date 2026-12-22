import { createFileRoute } from '@tanstack/react-router'
import { useFilterValues, useSheet } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet'
import { SheetThemePicker } from '@/components/report/sheet-theme'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, useVersus } from '@/components/teams/team-picker'
import { useOpponentOff } from '@/hooks/page-scope'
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
  const { missing, title } = useVersus()
  const filters = useFilterValues(team)
  const fd = filters.data?.status === 200 ? filters.data.data : undefined
  // shortcut: /sheet needs an opponent; with the coach's team not in the data a team they met stands in and every part aimed at it is left out. Upgrade: an optional opponent on /sheet.
  const stand = missing ? fd?.opponents?.[0]?.value : undefined
  const against = opponent ?? stand
  const q = useSheet(
    team,
    { opponent: against ?? '', window: window ?? 'all' },
    { query: { enabled: !!against } },
  )
  const s = q.data?.status === 200 ? q.data.data : undefined
  const named = useReportMeta(team, opponent, window, fd)
  const meta = s ? { ...named, window: windowLabel(s.window) } : named
  return (
    <>
      <PageHead
        title={title}
        sub="One to three printable pages for the desk: how they draft, what they aim at you and the series ahead."
        answer={s}
        filters={against ? ['window'] : undefined}
        defaultWindow="all"
      >
        {against && (
          <>
            <ReportActions ready={!!s} />
            <span className="no-print">
              <SheetThemePicker />
            </span>
          </>
        )}
      </PageHead>
      {missing && <NotInData what="this report leaves out what they aim at you." />}
      {!against && !missing && (
        <NeedOpponent
          off={off}
          missing="If the opponent is not in the list, the report still works and leaves out what they aim at you."
        />
      )}
      {against && <Status pending={q.isPending} res={q.data} />}
      {s && against && <Sheet s={s} meta={meta} team={team} opponent={opponent} window={window} />}
    </>
  )
}
