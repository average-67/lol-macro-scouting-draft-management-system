import { once } from '@/lib/query/query'
import { Link } from '@tanstack/react-router'
import { Popover } from 'radix-ui'
import type { LaneCounter, Role } from '@/api/generated'
import { useLaneCounters } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { Holds } from './holds'
import { grown } from '@/lib/app/grow'
import { tipOn } from '@/lib/app/tips/tips'
import { ok } from '@/lib/query/api'
import { answerTip } from '@/lib/draft/answer-tip'
import { signedText } from '@/lib/text/units'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { useLinks } from '@/hooks/address/use-links'
import { useRouteTeam } from '@/hooks/data/use-teams'

type LaneLeadersProps = { champion: string; role?: Role | null; label?: string }

export function LaneLeaders({ champion, role, label = 'Lane answers' }: LaneLeadersProps) {
  const known = useLaneCounters(champion, role ? { role } : undefined, once).data
  const stronger = ok(known)?.stronger ?? []
  if (stronger.length === 0) return null
  return (
    <Popover.Root>
      <Popover.Trigger className="tap h-8 cursor-pointer rounded-md border border-input px-3 text-label text-muted-foreground hover:text-foreground">
        {label}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={4 * grown()}
          collisionPadding={12 * grown()}
          className="z-20 w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-popover p-3 shadow-3"
        >
          <Leaders champion={champion} stronger={stronger} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

type LeadersProps = { champion: string; stronger: LaneCounter[] }

function Leaders({ champion, stronger }: LeadersProps) {
  return (
    <>
      <p className="mb-2 flex items-center justify-between gap-2 text-label font-medium">
        Gold ahead of {champion} at 15:00
        <Holds kind="lane_flag" />
      </p>
      <LaneFaces champion={champion} list={stronger.slice(0, 5)} />
    </>
  )
}

type LaneFacesProps = { champion: string; list: LaneCounter[] }

function LaneFaces({ champion, list }: LaneFacesProps) {
  const team = useRouteTeam() ?? ''
  const links = useLinks(useCarriedSearch(team).vs)
  return (
    <ul className="flex gap-4">
      {list.map((l) => (
        <li key={l.champion}>
          <Link
            {...links.champion(l.champion)}
            aria-label={`${l.champion} ${signedText(l.edge_gold)}`}
            className="grid justify-items-center gap-1 rounded-md text-label font-medium hover:text-brand focus-visible:outline-2 focus-visible:outline-ring"
            {...tipOn(answerTip(l, champion))}
          >
            <ChampionIcon name={l.champion} size={40} />
            {signedText(l.edge_gold)}
          </Link>
        </li>
      ))}
    </ul>
  )
}

const OPEN_FACES = 3

export function HardLanes({ champion, role }: Pick<LaneLeadersProps, 'champion' | 'role'>) {
  const q = useLaneCounters(champion, role ? { role } : undefined, once)
  const list = ok(q.data)?.stronger.slice(0, OPEN_FACES) ?? []
  if (list.length === 0) return null
  return (
    <div className="mt-4">
      <p className="mb-2 flex items-center gap-2 text-label text-muted-foreground">
        Hard to lane against, gold at 15:00
        <Holds kind="lane_flag" />
      </p>
      <LaneFaces champion={champion} list={list} />
    </div>
  )
}
