import { useChampions } from '@/api/generated'
import { cn } from '@/lib/utils'

// shortcut: one pinned Data Dragon version; read the latest from versions.json when patches matter.
const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion'

export function ChampionIcon({ name, size = 24, banned, className }: { name: string; size?: number; banned?: boolean; className?: string }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const icon = data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return (
    <span
      className={cn('relative inline-block shrink-0 overflow-hidden rounded-sm bg-secondary', className)}
      style={{ width: size, height: size }}
      title={banned ? `${name} banned` : name}
    >
      {icon && <img src={`${DDRAGON}/${icon}.png`} alt={name} className={cn('icon-pop size-full', banned && 'opacity-45 grayscale')} />}
      {banned && <span className="absolute inset-0 grid place-items-center text-foreground">×</span>}
    </span>
  )
}
