import { useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import type { OffReason } from '@/hooks/page-scope'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { CLOUD9 } from '@/lib/teams/team-option'
import { Button } from '@/components/ui/button'
import { TeamList } from './team-list'

type NeedOpponentProps = { what: string; off?: OffReason; missing?: string }

export function NeedOpponent({ what, off, missing }: NeedOpponentProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const mine = useMyTeam() ?? CLOUD9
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
  const group = teams.find((t) => t.slug === team)?.group
  const shown = teams
    .filter((t) => t.slug !== team)
    .map((t) => ({ ...t, off: off?.(t.slug) }))
    .sort((a, b) => Number(b.group === group) - Number(a.group === group))
  return (
    <section
      aria-label="Pick your team"
      className="mt-8 rounded-lg border border-border bg-card p-5 shadow-1"
    >
      <h2 className="text-section font-semibold">Pick your team</h2>
      <p className="mt-1 max-w-[65ch] text-muted-foreground">{what}</p>
      <div className="mt-4">
        <TeamList teams={shown} onPick={set} inline />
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
