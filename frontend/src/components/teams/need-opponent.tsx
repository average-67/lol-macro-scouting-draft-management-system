import { useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import type { OffReason } from '@/hooks/page-scope'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { Button } from '@/components/ui/button'
import { YOURS } from './team-dialog'
import { TeamField } from './team-field'

export function NeedOpponent({
  what,
  title = YOURS,
  off,
  missing,
}: {
  what: string
  title?: string
  off?: OffReason
  missing?: string
}) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const mine = useMyTeam()
  const remembered = teams.find((t) => t.slug === mine && t.slug !== team && !off?.(t.slug))?.slug
  const fill = useEffectEvent((vs: string) =>
    navigate({ to: '.', search: { ...search, vs }, replace: true }),
  )
  useEffect(() => {
    if (remembered) fill(remembered)
  }, [remembered])
  const set = (vs: string) => {
    rememberMyTeam(vs)
    navigate({ to: '.', search: { ...search, vs } })
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      main.tabIndex = -1
      main.focus({ preventScroll: true })
    }
  }
  return (
    <section
      aria-label="Pick your team"
      className="mt-8 rounded-lg border border-border bg-card p-5 shadow-1"
    >
      <h2 className="text-section font-semibold">Pick your team</h2>
      <p className="mt-1 max-w-[65ch] text-muted-foreground">{what}</p>
      <div className="mt-4">
        <TeamField label="Your team" value="" onPick={set} exclude={team} title={title} off={off} />
      </div>
      {missing && (
        <p className="mt-4 text-muted-foreground">
          {missing}{' '}
          <Button
            onClick={() => rememberMyTeam(NOT_IN_DATA)}
            variant="link"
            className="font-medium underline-offset-2"
          >
            My team is not in the data
          </Button>
        </p>
      )}
    </section>
  )
}
