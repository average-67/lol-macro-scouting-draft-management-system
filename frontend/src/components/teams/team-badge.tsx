import { useTeamList } from '@/hooks/use-teams'
import { cn } from '@/lib/utils'

const SHAPES = {
  circle: <circle cx="24" cy="24" r="21" />,
  shield: <path d="M24 3 43 9v14c0 11-8 19-19 23C13 42 5 34 5 23V9Z" />,
  square: <rect x="4" y="4" width="40" height="40" rx="6" />,
  hexagon: <path d="M24 2 43 13v22L24 46 5 35V13Z" />,
  diamond: <path d="M24 1 47 24 24 47 1 24Z" />,
}
const KINDS = Object.keys(SHAPES) as (keyof typeof SHAPES)[]
const COLOURS = 10

/** Dark ink on a light badge colour, white on a dark one (#rrggbb). */
const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? 'var(--badge-ink)' : '#ffffff'
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function TeamBadge({
  slug,
  tag,
  className,
}: {
  slug: string
  tag: string
  className?: string
}) {
  const h = hash(slug)
  const own = useTeamList().list.find((t) => t.slug === slug)
  const colour = own?.colour ?? `var(--badge-${(h % COLOURS) + 1})`
  const ink = own?.colour ? inkOn(own.colour) : 'var(--badge-ink)'
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={cn('size-16 shrink-0', className)}>
      <g fill={colour} stroke={ink} strokeOpacity={0.25} strokeWidth={2.5}>
        {SHAPES[KINDS[Math.floor(h / COLOURS) % KINDS.length]]}
      </g>
      <text
        x="24"
        y="25"
        textAnchor="middle"
        dominantBaseline="middle"
        fill={ink}
        fontSize={tag.length > 3 ? 11 : 13}
        fontWeight={700}
      >
        {tag}
      </text>
    </svg>
  )
}
