import { createFileRoute } from '@tanstack/react-router'
import { useFilters, useSheet } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, OpponentField, useVersus } from '@/components/teams/team-picker'
import { useOpponentOff } from '@/hooks/page-scope'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch(...PAGE_KEYS.report),
  component: Brief,
})

function Brief() {
  const off = useOpponentOff('all')
  const { team } = Route.useParams()
  const { window, vs: opponent } = Route.useSearch()
  const { missing, title } = useVersus()
  const filters = useFilters(team)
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
  const meta = useReportMeta(team, opponent, window, fd, s?.window)
  return (
    <>
      <PageHead title={title} answer={s} filters={['window']} defaultWindow="all">
        <OpponentField off={off} />
        {against && <ReportActions ready={!!s} />}
      </PageHead>
      {missing && <NotInData what="this report leaves out what they aim at you." />}
      {!against && !missing && (
        <NeedOpponent
          off={off}
          missing="If your team is not in the list, the report still works and leaves out what they aim at you."
          what="The match report is a plan of one to three printable pages for the desk: how they draft, what they aim at you and the series ahead, ready to edit and print."
        />
      )}
      {against && <Status pending={q.isPending} res={q.data} />}
      {s && against && <Sheet s={s} meta={meta} team={team} opponent={opponent} window={window} />}
    </>
  )
}
