import type { Trait, TraitKey } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { greyClass } from '@/lib/stats/count'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

type Look = { label: string; unit: string; digits: number; scale?: number; signed?: boolean }

const LEADS = [
  { of: 'cs', name: 'Creeps', digits: 1 },
  { of: 'xp', name: 'Experience', digits: 0 },
  { of: 'gold', name: 'Gold', digits: 0 },
] as const
const MINUTES = [10, 15, 20] as const

const RATES: Partial<Record<TraitKey, Look>> = {
  cs_per_min_15: { label: 'Creeps at 15:00', unit: 'per min', digits: 1 },
  damage_share: { label: 'Share of team damage', unit: '%', digits: 0, scale: 100 },
  vision_per_min: { label: 'Vision score', unit: 'per min', digits: 2 },
  wards_cleared_per_min: { label: 'Wards cleared', unit: 'per min', digits: 2 },
}

const shown = (v: number, l: Look) => {
  const text = (v * (l.scale ?? 1)).toFixed(l.digits)
  if (/^-0\.?0*$/.test(text)) return text.slice(1) // a lead that rounds to zero has no sign
  return l.signed && !text.startsWith('-') && Number(text) > 0 ? `+${text}` : text
}

/** Top or bottom three of the role: the only ranks the traits test covers. */
const atEdge = (t: Trait) => t.rank <= 3 || t.rank > t.ranked - 3

/** Place on the role line, 0 = lowest in the role, 100 = highest. */
export const rankPos = (t: Pick<Trait, 'rank' | 'ranked'>) =>
  t.ranked > 1 ? (100 * (t.ranked - t.rank)) / (t.ranked - 1) : 50

function Strip({ t, look, label }: { t: Trait; look: Look; label?: string }) {
  const text = (v: number) =>
    `${shown(v, look)}${look.unit && (look.unit === '%' ? '%' : ` ${look.unit}`)}`
  return (
    <div
      data-tip={tip(
        `${look.label}: ${text(t.value)}`,
        look.signed ? undefined : gapLine(t.value, t.league, text, 'the role'),
        `Rank ${t.rank} of ${t.ranked} in the role`,
        xOfN(t.played),
      )}
      className={cn('row-live -m-1 min-w-0 rounded-sm p-1', greyClass(t.played))}
    >
      {label && <span>{label}</span>}
      <span
        role="img"
        aria-label={`${look.label}: rank ${t.rank} of ${t.ranked} in the role`}
        className="relative mx-1.5 my-2.5 block h-0.5 rounded-full bg-track"
      >
        <span className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-foreground" />
        <span
          className={cn(
            'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full',
            isSmall(t.played) ? 'bg-faint' : 'bg-primary',
          )}
          style={{ left: `${rankPos(t)}%` }}
        />
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-medium tabular-nums">{text(t.value)}</span>
        {t.ranked >= 8 && atEdge(t) && <Holds kind={t.kind} />}
      </div>
      <div className="text-caption text-muted-foreground tabular-nums">
        {!look.signed && (
          <span className="block">
            role {shown(t.league, look)}
            {look.unit === '%' && '%'}
          </span>
        )}
        <span className="block">
          rank {t.rank} of {t.ranked}
        </span>
        <span className="block">{xOfN(t.played)}</span>
      </div>
    </div>
  )
}

function Leads({ traits }: { traits: Trait[] }) {
  const grid = 'grid grid-cols-3 gap-x-4 gap-y-1 @md:grid-cols-[6rem_repeat(3,minmax(0,1fr))]'
  return (
    <section aria-label="Against the lane opponent" className="grid content-start gap-3">
      <h4 className="text-label text-faint">Lead over the lane opponent</h4>
      <div className={cn(grid, 'font-medium')}>
        {MINUTES.map((m, i) => (
          <span key={m} className={i === 0 ? '@md:col-start-2' : undefined}>
            {m}:00
          </span>
        ))}
      </div>
      {LEADS.map(({ of, name, digits }) => (
        <div key={of} className={grid}>
          <span className="font-medium @max-md:col-span-full">{name}</span>
          {MINUTES.map((m) => {
            const t = traits.find((x) => x.trait === `${of}_diff_${m}`)
            const label = `${name} lead at ${m}:00`
            return t ? (
              <Strip key={m} t={t} look={{ label, unit: '', digits, signed: true }} />
            ) : (
              <span key={m}>—</span>
            )
          })}
        </div>
      ))}
    </section>
  )
}

export function TraitList({ traits }: { traits: Trait[] }) {
  const rates = traits.flatMap((t) => {
    const look = RATES[t.trait]
    return look ? [{ t, look }] : []
  })
  return (
    <div aria-label="Traits" className="grid gap-x-12 gap-y-6 @3xl:grid-cols-[3fr_2fr]">
      <Leads traits={traits} />
      <section aria-label="Over the game" className="grid content-start gap-3">
        <h4 className="text-label text-faint">Over the game</h4>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {rates.map(({ t, look }) => (
            <Strip key={t.trait} t={t} look={look} label={look.label} />
          ))}
        </div>
      </section>
    </div>
  )
}
