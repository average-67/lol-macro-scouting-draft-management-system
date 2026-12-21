import { Popover } from 'radix-ui'
import { useState } from 'react'
import type { Role } from '@/api/generated'
import { useLaneCounters } from '@/api/generated'
import { ChampionIcon } from './champion-icon'
import { Share as ShareText } from './count'
import { Holds } from './holds'
import { gamesLabel } from '@/lib/text/format'

/** Popover: champions expected to lead this champion's lane by 250+ gold at 15:00 (GET /api/champions/{champion}/lane-counters). */
export function LaneLeaders({
  champion,
  role,
  label = 'Lane answers',
}: {
  champion: string
  role?: Role | null
  label?: string
}) {
  return (
    <Popover.Root>
      <Popover.Trigger className="cursor-pointer rounded-md border border-input px-2 py-0.5 text-label text-muted-foreground hover:text-foreground">
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          data-card="off"
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="z-20 w-72 rounded-lg border border-border bg-card p-3 shadow-3"
        >
          <Leaders champion={champion} role={role} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Leaders({ champion, role: start }: { champion: string; role?: Role | null }) {
  const [role, setRole] = useState<Role | undefined>(start ?? undefined)
  const q = useLaneCounters(champion, role ? { role } : undefined, {
    query: { staleTime: Infinity },
  })
  if (q.isPending) return <p className="text-label text-faint">Loading</p>
  if (q.data?.status !== 200)
    return <p className="text-label text-faint">No lane answers for {champion}.</p>
  const { stronger: leaders, role: r } = q.data.data
  return (
    <>
      <div role="group" aria-label="Role" className="mb-2 flex flex-wrap gap-1">
        {(['top', 'jungle', 'mid', 'bot', 'support'] as const).map((r0) => (
          <button
            key={r0}
            type="button"
            aria-pressed={r === r0}
            onClick={() => setRole(r0)}
            className={`rounded-[4px] border border-input px-1.5 py-0.5 text-caption capitalize ${r === r0 ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {r0}
          </button>
        ))}
      </div>
      <p className="mb-2 text-label text-muted-foreground">
        Who leads {champion} in {r} by 250+ gold at 15:00
        {leaders[0] ? `, from ${gamesLabel(leaders[0].own_games)} of ${champion} in ${r}` : ''}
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
                {l.met.total > 0 ? <ShareText value={l.met} compact /> : 'never met'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-caption text-faint">
        Counted lane gold at 15:00. <Holds kind="lane_flag" />
      </p>
    </>
  )
}
