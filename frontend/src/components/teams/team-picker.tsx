import { useNavigate } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { Control } from '@/components/filters/filter-panel'
import { Button } from '@/components/ui/button'
import type { OffReason } from '@/hooks/page-scope'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { cloud9First } from '@/lib/teams/team-option'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'

export function useVersus() {
  const team = useRouteTeam() ?? ''
  const { vs } = usePageSearch()
  const { name } = useTeamList()
  const mine = useMyTeam()
  const missing = !vs && mine === NOT_IN_DATA
  return {
    missing,
    title: vs
      ? `${name(team)} (opponent) vs ${name(vs)} (your team)`
      : missing
        ? `${name(team)} (opponent) vs your team`
        : undefined,
  }
}

type NotInDataProps = { what: string }

export function NotInData({ what }: NotInDataProps) {
  return (
    <p role="status" className="no-print mt-4 text-muted-foreground">
      Your team is not in the data, so {what}{' '}
      <Button
        onClick={() => rememberMyTeam('')}
        variant="link"
        className="font-medium underline-offset-2"
      >
        Pick your team
      </Button>
    </p>
  )
}

type OpponentFieldProps = { off?: OffReason; label?: string; any?: string }

export function OpponentField({
  off,
  label = 'Your team',
  any = 'Choose a team',
}: OpponentFieldProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const set = (vs?: string) => {
    rememberMyTeam(vs ?? '')
    navigate({ to: '.', search: { ...search, vs } })
  }
  return (
    <div className="flex items-center gap-2">
      <Control
        f={{
          key: 'vs',
          label,
          any,
          required: true,
          values: search.vs ? [search.vs] : [],
          choices: cloud9First(teams.filter((t) => t.slug !== team))
            .map((t) => ({ value: t.slug, label: t.name, off: off?.(t.slug) }))
            .sort((a, b) => Number(!!a.off) - Number(!!b.off)),
          onChange: (v) => set(v[0]),
        }}
      />
      {search.vs && (
        <Button
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => set(undefined)}
          variant="ghost"
          className="grid size-6 place-items-center"
        >
          <X aria-hidden className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
