import { once } from '@/lib/query/query'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useChampions } from '@/api/generated'
import { CDN } from '@/lib/game/ddragon'
import { splashOf, tileOf } from '@/lib/game/head-art'
import { tipOn } from '@/lib/app/tips'
import { cn } from '@/lib/utils'

export const DDRAGON = `${CDN}/img/champion`
/** Summoner's Rift, the map behind Vision and fights and its Start tile. */
export const MAP_IMAGE = `${CDN}/img/map/map11.png`

export function ChampionIcon({
  name,
  size = 24,
  banned,
  quiet,
  bare,
  className,
}: {
  name: string
  size?: number
  banned?: boolean
  quiet?: boolean
  bare?: boolean
  className?: string
}) {
  const { data } = useChampions(once)
  const icon = data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
  const state = quiet ? 'Locked' : banned ? 'Banned' : undefined
  const tip = {
    title: name,
    sub: state,
    picture: icon ? (
      <ChampionIcon name={name} size={state ? 36 : 20} banned={banned} quiet={quiet} />
    ) : undefined,
    quiet: !state,
  }
  return (
    <span
      className={cn(
        'relative inline-block shrink-0 overflow-hidden rounded-sm bg-secondary',
        className,
      )}
      style={{ width: size, height: size }}
      {...tipOn<HTMLSpanElement>(bare ? undefined : tip)}
    >
      {/* a ban keeps the portrait recognisable in both themes: half grey, no fade, a red corner mark; a locked champion fades */}
      {icon && (
        <img
          src={`${DDRAGON}/${icon}.png`}
          srcSet={size > 64 ? `${tileOf(icon)} 2x` : undefined}
          alt={name}
          className={cn('size-full', quiet ? 'opacity-45 grayscale' : banned && 'grayscale-[60%]')}
        />
      )}
      {banned && !quiet && (
        <span
          aria-hidden
          className="absolute right-0 bottom-0 grid size-[45%] min-h-2.5 min-w-2.5 place-items-center rounded-tl-sm bg-background text-negative"
        >
          <X strokeWidth={4} className="size-3/4" />
        </span>
      )}
    </span>
  )
}

function useIconId(name?: string) {
  const { data } = useChampions(once)
  return data?.status === 200 ? data.data.find((c) => c.name === name)?.icon : undefined
}

/** The wide picture of a champion, the ground of a hero. */
export function useSplash(name?: string) {
  const id = useIconId(name)
  return id && splashOf(id)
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

/** The wide picture as the ground of a `PhotoTile`. */
export function WideArt({ name }: { name: string }) {
  const src = useSplash(name)
  return (
    src && (
      <img
        src={src}
        alt=""
        loading="lazy"
        className="absolute inset-0 -z-10 size-full object-cover object-[50%_20%]"
      />
    )
  )
}

/** The picture of a champion in a small tile. */
export const TileArt = ({ name }: { name: string }) => (
  <LoadingArt
    name={name}
    className="turn absolute inset-0 size-full object-cover object-[50%_18%] [--by:0deg]"
  />
)

type Spell = { name: string; image: { full: string } }

const PASSIVE = 'Passive'

function useSpells(name: string) {
  const id = useIconId(name)
  return useQuery({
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
  }).data
}

const spellTip = ({ key, name, src }: Spell & { key: string; src: string }) => ({
  title: name,
  ...(key === PASSIVE ? { sub: PASSIVE } : { keys: key }),
  picture: <img src={src} alt="" width={20} height={20} className="rounded-sm" />,
  quiet: true,
})

type SpellsProps = { name: string; size?: number; ultimate?: boolean }

/** Passive and the four abilities of one champion, or its ultimate alone, from Data Dragon; names on hover. */
export function Spells({ name, size = 28, ultimate }: SpellsProps) {
  const spells = useSpells(name)?.map((s, i) => ({
    ...s,
    key: [PASSIVE, 'Q', 'W', 'E', 'R'][i]!,
  }))
  return (
    <span className="flex gap-1">
      {(ultimate ? spells?.slice(-1) : spells)?.map((s) => (
        <img
          key={s.src}
          src={s.src}
          alt={s.name}
          {...tipOn<HTMLImageElement>(spellTip(s))}
          width={size}
          height={size}
          className="rounded-sm"
        />
      ))}
    </span>
  )
}
