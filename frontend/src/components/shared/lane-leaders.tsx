import { once } from '@/lib/query/query'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import type { Role } from '@/api/generated'
import { useLaneCounters } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { ChampionIcon } from './champion-icon'
import { Share as ShareText } from './share'
import { Holds } from './holds'
import { Seg } from './layout'
import { tipOn } from '@/lib/app/tips'
import { capitalise } from '@/lib/text/format'
import { xOfN } from '@/lib/stats/shapes'
import { signedText, unitCount } from '@/lib/text/units'
import { Skeleton } from '@/components/ui/skeleton'
import { useCarriedSearch } from '@/hooks/use-carried-search'
import { useLinks } from '@/hooks/use-links'
import { useRouteTeam } from '@/hooks/use-teams'
import { GoLink } from './go'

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
  const known = useLaneCounters(champion, role ? { role } : undefined, once).data
  if (known?.status === 200 && known.data.stronger.length === 0) return null
  return (
    <Popover.Root>
      <Popover.Trigger className="tap h-8 cursor-pointer rounded-md border border-input px-3 text-label text-muted-foreground hover:text-foreground">
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="z-20 w-[23rem] max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-popover p-3 shadow-3"
        >
          <Leaders champion={champion} role={role} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Leaders({ champion, role: start }: { champion: string; role?: Role | null }) {
  const [role, setRole] = useState<Role | undefined>(start ?? undefined)
  const q = useLaneCounters(champion, role ? { role } : undefined, once)
  const team = useRouteTeam() ?? ''
  const links = useLinks(useCarriedSearch(team).vs)
  if (q.isPending) return <Skeleton role="status" aria-label="Loading" className="h-40" />
  if (q.data?.status === 404)
    return <p className="text-label text-faint">No lane answers for {champion}.</p>
  if (q.data?.status !== 200) return <FailedNote res={q.data} />
  const { stronger: leaders, role: r } = q.data.data
  return (
    <>
      <div className="mb-2">
        <Seg
          label="Role"
          value={r}
          options={(['top', 'jungle', 'mid', 'bot', 'support'] as const).map(
            (x) => [x, capitalise(x)] as const,
          )}
          onChange={setRole}
        />
      </div>
      <p className="mb-2 text-label text-muted-foreground">
        Who leads {champion} in {r} by 250+ gold at 15:00
        {leaders[0] ? `, from ${unitCount(leaders[0].own_games)} of ${champion} in ${r}` : ''}
      </p>
      {leaders.length === 0 ? (
        <p className="text-label text-faint">No champion with enough games leads it.</p>
      ) : (
        <ul className="space-y-1.5">
          {leaders.slice(0, 5).map((l) => (
            <li key={l.champion} className="flex items-center gap-2">
              <ChampionIcon name={l.champion} size={20} />
              <span className="flex-1">
                <GoLink go={links.champion(l.champion)}>{l.champion}</GoLink>
              </span>
              <span className="font-medium">{signedText(l.edge_gold)}</span>
              <span
                className="xn"
                {...tipOn(
                  l.met.total > 0
                    ? `${champion} was behind at 15:00 in ${xOfN(l.met, 'games')}`
                    : undefined,
                )}
              >
                {l.met.total > 0 ? (
                  <ShareText share={l.met} unit="games" percent compact />
                ) : (
                  'never met'
                )}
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
