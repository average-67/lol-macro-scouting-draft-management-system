import { useHabits } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { HeadKpis } from './head-kpis'

type TeamKpisProps = { team: string; window: string; still?: boolean }

export function TeamKpis({ team, window, still }: TeamKpisProps) {
  const q = useHabits(team, { window })
  const r = ok(q.data)?.record
  return (
    <HeadKpis
      still={still}
      pending={q.isPending}
      stale={q.isPlaceholderData}
      items={
        r && [
          { label: 'Games won', share: r.games, unit: 'games' },
          { label: 'Won on blue', share: r.blue, unit: 'games', league: r.league_blue },
          { label: 'Won on red', share: r.red, unit: 'games' },
        ]
      }
    />
  )
}
