import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTeams } from '@/api/generated'

/** The "against" team of pages that compare two teams; lives in the URL as `opponent`. */
export function OpponentSelect() {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  return (
    <label className="flex items-center gap-2 text-label text-muted-foreground">
      Against
      <select
        className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
        value={search.opponent ?? ''}
        onChange={(e) => navigate({ to: '.', search: { ...search, opponent: e.target.value || undefined } })}
      >
        <option value="">Pick a team</option>
        {list
          .filter((t) => t.slug !== search.team)
          .map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.name}
            </option>
          ))}
      </select>
    </label>
  )
}
