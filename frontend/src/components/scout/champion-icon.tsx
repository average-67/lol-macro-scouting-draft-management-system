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

/** The one splash per screen: a champion's art behind a dark fade, content on the left. */
export function ChampionSplash({ name, children }: { name: string; children: React.ReactNode }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const icon = data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-card">
      {icon && (
        <img
          src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${icon}_0.jpg`}
          alt=""
          className="absolute inset-y-0 right-0 h-full w-[70%] object-cover object-[50%_20%]"
        />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--card)_35%,transparent_85%)]" />
      <div className="relative p-6">{children}</div>
    </div>
  )
}
