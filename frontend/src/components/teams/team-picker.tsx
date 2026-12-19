import { useNavigate } from '@tanstack/react-router'
import { ChevronsUpDown, X } from 'lucide-react'
import type { OffReason } from '@/hooks/page-scope'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { useTeamDialog, YOURS } from './team-dialog'
import { TeamTag } from './team-tag'

export function useVersus() {
  const team = useRouteTeam() ?? ''
  const { vs } = usePageSearch()
  const { name } = useTeamList()
  const mine = useMyTeam()
  const missing = !vs && mine === NOT_IN_DATA
  return {
    missing,
    title: vs ? `${name(team)} vs ${name(vs)}` : missing ? `${name(team)} vs your team` : undefined,
  }
}

function useSetVersus() {
  const search = usePageSearch()
  const navigate = useNavigate()
  return (vs?: string) => navigate({ to: '.', search: { ...search, vs } })
}

export function NotInData({ what }: { what: string }) {
  const team = useRouteTeam() ?? ''
  const setVersus = useSetVersus()
  const { ask } = useTeamDialog()
  return (
    <p role="status" className="no-print mt-4 text-muted-foreground">
      Your team is not in the data, so {what}{' '}
      <button
        type="button"
        onClick={() =>
          ask({
            title: YOURS,
            exclude: team,
            onPick: (vs) => (rememberMyTeam(vs), setVersus(vs)),
          })
        }
        className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        Pick your team
      </button>
    </p>
  )
}

export function OpponentField({
  label = 'Your team',
  title = YOURS,
  required,
  off,
}: {
  label?: string
  title?: string
  required?: boolean
  off?: OffReason
}) {
  const team = useRouteTeam() ?? ''
  const { vs } = usePageSearch()
  const setVersus = useSetVersus()
  const { teams, ask } = useTeamDialog()
  const now = teams.find((t) => t.slug === vs)
  const set = (pick?: string) => {
    rememberMyTeam(pick ?? '')
    setVersus(pick)
  }
  return (
    <div className="flex items-center gap-2 text-label text-muted-foreground">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => ask({ title, current: vs, exclude: team, off, onPick: set })}
        className="flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1 text-foreground"
      >
        {now ? (
          <TeamTag tag={now.tag} name={now.name} />
        ) : (
          <span className="text-muted-foreground">Pick a team</span>
        )}
        <ChevronsUpDown aria-hidden className="size-3.5 text-faint" />
      </button>
      {now && !required && (
        <button
          type="button"
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => set(undefined)}
          className="grid size-6 place-items-center rounded-md hover:bg-accent"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  )
}
