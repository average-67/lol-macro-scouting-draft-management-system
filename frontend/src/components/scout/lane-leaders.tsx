import { useState } from 'react'
import type { Role } from '@/api/generated'
import { useLanes } from '@/api/generated'
import { ChampionIcon } from './champion-icon'
import { RateText } from './rate'

/** Popover: champions expected to lead this champion's lane by 250+ gold at 15:00 (GET /api/champions/{champion}/lanes). */
export function LaneLeaders({ champion, role, label = 'Lane answers' }: { champion: string; role?: Role | null; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <details
      className="relative inline-block text-left"
      onToggle={(e) => setOpen(e.currentTarget.open)}
      onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.removeAttribute('open')}
    >
      <summary className="cursor-pointer list-none rounded-md border border-input px-2 py-0.5 text-label text-muted-foreground hover:text-foreground">{label}</summary>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-72 rounded-lg border border-border bg-card p-3 shadow-lg">
          <Leaders champion={champion} role={role} />
        </div>
      )}
    </details>
  )
}

function Leaders({ champion, role }: { champion: string; role?: Role | null }) {
  const q = useLanes(champion, role ? { role } : undefined, { query: { staleTime: Infinity } })
  if (q.isPending) return <p className="text-label text-faint">Loading</p>
  if (q.data?.status !== 200) return <p className="text-label text-faint">No lane answers for {champion}.</p>
  const { leaders, role: r } = q.data.data
  return (
    <>
      <p className="mb-2 text-label text-muted-foreground">
        Who leads {champion} in {r} by 250+ gold at 15:00
      </p>
      {leaders.length === 0 ? (
        <p className="text-label text-faint">No champion with enough games leads it.</p>
      ) : (
        <ul className="space-y-1.5">
          {leaders.slice(0, 5).map((l) => (
            <li key={l.champion} className="flex items-center gap-2">
              <ChampionIcon name={l.champion} size={20} />
              <span className="flex-1">{l.champion}</span>
              <span className="text-gold">+{l.edge_gold}</span>
              <span className="xn" title="Meetings where the asked champion was behind at 15:00">
                {l.met.n > 0 ? <RateText rate={l.met} compact /> : 'never met'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-caption text-faint">Plain counts of lane gold, not win chances.</p>
    </>
  )
}
