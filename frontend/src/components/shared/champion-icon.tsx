import { useQuery } from '@tanstack/react-query'
import { useChampions } from '@/api/generated'
import { cn } from '@/lib/utils'

// shortcut: one pinned Data Dragon version for every icon, spell and the map; read the latest from versions.json when patches matter.
const CDN = 'https://ddragon.leagueoflegends.com/cdn/16.24.1'
const DDRAGON = `${CDN}/img/champion`
/** Summoner's Rift, the map behind Vision and fights and its Start tile. */
export const MAP_IMAGE = `${CDN}/img/map/map11.png`

export function ChampionIcon({
  name,
  size = 24,
  banned,
  quiet,
  className,
}: {
  name: string
  size?: number
  banned?: boolean
  quiet?: boolean
  className?: string
}) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const icon = data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  return (
    <span
      className={cn(
        'relative inline-block shrink-0 overflow-hidden rounded-sm bg-secondary',
        className,
      )}
      style={{ width: size, height: size }}
      title={banned ? `${name} banned` : quiet ? `${name}, locked` : name}
    >
      {/* a ban keeps the portrait recognisable in both themes: half grey, no fade, a red corner mark; a locked champion fades */}
      {icon && (
        <img
          src={`${DDRAGON}/${icon}.png`}
          alt={name}
          className={cn('size-full', quiet ? 'opacity-45 grayscale' : banned && 'grayscale-[60%]')}
        />
      )}
      {banned && !quiet && (
        <span
          aria-hidden
          className="absolute right-0 bottom-0 grid size-[45%] min-h-2.5 min-w-2.5 place-items-center rounded-tl-sm bg-background/90 text-[0.7em] leading-none font-bold text-negative"
        >
          ×
        </span>
      )}
    </span>
  )
}

/** The one splash per screen, dimmed on the right third so the verdict text keeps the eye. */
export function SplashImage({ name }: { name: string }) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  const icon = data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  if (!icon) return null
  return (
    <>
      <img
        src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${icon}_0.jpg`}
        alt=""
        className="absolute inset-y-0 right-0 hidden h-full w-1/3 object-cover object-[50%_20%] opacity-35 grayscale-[40%] md:block"
      />
      <div className="absolute inset-y-0 right-0 hidden w-1/3 bg-[linear-gradient(90deg,var(--card),transparent_70%)] md:block" />
    </>
  )
}

function useIconId(name: string) {
  const { data } = useChampions({ query: { staleTime: Infinity } })
  return data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
}

/** Loading-screen art: the tall portrait, used as the one hero image where a single champion is the subject. */
export function LoadingArt({ name, className }: { name: string; className?: string }) {
  const id = useIconId(name)
  if (!id) return null
  return (
    <img
      src={`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${id}_0.jpg`}
      alt=""
      className={className}
    />
  )
}

type Spell = { name: string; image: { full: string } }

/** Passive and the four abilities of one champion, from Data Dragon; names on hover. */
export function Spells({ name, size = 28 }: { name: string; size?: number }) {
  const id = useIconId(name)
  const q = useQuery({
    queryKey: ['ddragon-champion', id],
    enabled: !!id,
    staleTime: Infinity,
    queryFn: async () => {
      const r = await fetch(`${CDN}/data/en_US/champion/${id}.json`)
      const d = (await r.json()).data[id!] as { passive: Spell; spells: Spell[] }
      return [
        { ...d.passive, src: `${CDN}/img/passive/${d.passive.image.full}` },
        ...d.spells.map((s) => ({ ...s, src: `${CDN}/img/spell/${s.image.full}` })),
      ]
    },
  })
  return (
    <span className="flex gap-1">
      {q.data?.map((s, i) => (
        <img
          key={s.src}
          src={s.src}
          alt={s.name}
          title={`${['Passive', 'Q', 'W', 'E', 'R'][i]}: ${s.name}`}
          width={size}
          height={size}
          className="rounded-sm"
        />
      ))}
    </span>
  )
}
