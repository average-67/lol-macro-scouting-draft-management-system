import type { Trait, TraitKey } from '@/api/generated'
import { GapBar } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { SubHead } from '@/components/shared/layout'
import { greyClass, sampleLine } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { gapLine, pointsLine, tip } from '@/lib/stats/tip'
import { sampleText } from '@/lib/text/format'
import { cn } from '@/lib/utils'

type Look = { label: string; unit: string; digits: number; scale?: number; signed?: boolean }

const LEADS = [
  { of: 'cs', name: 'Creeps', digits: 1 },
  { of: 'xp', name: 'Experience', digits: 0 },
  { of: 'gold', name: 'Gold', digits: 0 },
] as const
const MINUTES = [10, 15, 20] as const

const RATES: Partial<Record<TraitKey, Look>> = {
  cs_per_min_15: { label: 'Creeps a minute to 15:00', unit: '', digits: 1 },
  damage_share: { label: 'Share of team damage', unit: '%', digits: 0, scale: 100 },
  vision_per_min: { label: 'Vision score a minute', unit: '', digits: 2 },
  wards_cleared_per_min: { label: 'Wards cleared a minute', unit: '', digits: 2 },
}

const shown = (v: number, { unit, digits, scale = 1, signed }: Look) => {
  const rounded = Number((v * scale).toFixed(digits)) || 0
  const text = rounded.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    signDisplay: signed ? 'exceptZero' : 'auto',
  })
  return `${text}${unit}`
}

/** Top or bottom three of the role: the only ranks the traits test covers. */
const atEdge = (t: Trait) => t.rank <= 3 || t.rank > t.ranked - 3

/** Place on the role line, 0 = lowest in the role, 100 = highest. */
export const rankPos = (t: Pick<Trait, 'rank' | 'ranked'>) =>
  t.ranked > 1 ? (100 * (t.ranked - t.rank)) / (t.ranked - 1) : 50

function gapToRole({ value, league }: Trait, look: Look) {
  if (look.signed) return undefined
  return look.unit === '%'
    ? pointsLine(100 * value, 100 * league, 'the role')
    : gapLine(value, league, (v) => shown(v, look), 'the role')
}

type StripProps = { t: Trait; look: Look; label?: string; named?: Trait; room?: boolean }

function Strip({ t, look, label, named, room }: StripProps) {
  const pos = rankPos(t)
  const text = (v: number) => shown(v, look)
  return (
    <div
      data-tip={tip(
        `${look.label}: ${text(t.value)}`,
        gapToRole(t, look),
        `Rank ${t.rank} of ${t.ranked} in the role`,
        sampleLine(t.played),
      )}
      tabIndex={0}
      className={cn(
        '-m-1 min-w-0 rounded-sm p-1 focus-visible:outline-2 focus-visible:outline-ring',
        greyClass(t.played),
      )}
    >
      {label && <span>{label}</span>}
      <span
        role="img"
        aria-label={`${look.label}: rank ${t.rank} of ${t.ranked} in the role`}
        className={cn('my-1.5 block', room && 'pt-3.5')}
      >
        <GapBar
          width={Math.abs(pos - 50)}
          more={pos > 50}
          small={isSmall(t.played)}
          name={t === named ? 'middle rank' : undefined}
        />
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-medium tabular-nums">{text(t.value)}</span>
        {t.ranked >= 8 && atEdge(t) && <Holds kind={t.kind} />}
      </div>
      <div className="text-caption text-muted-foreground tabular-nums">
        {!look.signed && <span className="block">role {text(t.league)}</span>}
        <span className="block">
          rank {t.rank} of {t.ranked}
        </span>
        <span className="block">{sampleText(t.played)}</span>
      </div>
    </div>
  )
}

const leadOf = (traits: Trait[], of: string, minute: number) =>
  traits.find((x) => x.trait === `${of}_diff_${minute}`)

function Leads({ traits, named }: { traits: Trait[]; named?: Trait }) {
  const grid = 'grid grid-cols-3 gap-x-4 gap-y-1 sm:grid-cols-[6rem_repeat(3,minmax(0,1fr))]'
  return (
    <section aria-label="Against the lane opponent">
      <SubHead>Lead over the lane opponent, bar: rank in the role in their league</SubHead>
      <div className="grid gap-3">
        <div className={cn(grid, 'font-medium')}>
          {MINUTES.map((m, i) => (
            <span key={m} className={i === 0 ? 'sm:col-start-2' : undefined}>
              {m}:00
            </span>
          ))}
        </div>
        {LEADS.map(({ of, name, digits }) => (
          <div key={of} className={grid}>
            <span className="font-medium max-sm:col-span-full">{name}</span>
            {MINUTES.map((m) => {
              const t = leadOf(traits, of, m)
              const label = `${name} lead at ${m}:00`
              return t ? (
                <Strip
                  key={m}
                  t={t}
                  look={{ label, unit: '', digits, signed: true }}
                  named={named}
                  room={MINUTES.some((other) => named && leadOf(traits, of, other) === named)}
                />
              ) : (
                <span key={m}>—</span>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

export function TraitList({ traits }: { traits: Trait[] }) {
  const rates = traits.flatMap((t) => {
    const look = RATES[t.trait]
    return look ? [{ t, look }] : []
  })
  const named =
    LEADS.flatMap(({ of }) => MINUTES.map((m) => leadOf(traits, of, m))).find(Boolean) ??
    rates[0]?.t
  return (
    <div aria-label="Traits" className="grid gap-x-12 gap-y-6 lg:grid-cols-[3fr_2fr]">
      <Leads traits={traits} named={named} />
      <section aria-label="Over the game">
        <SubHead>Over the game, bar: rank in the role in their league</SubHead>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {rates.map(({ t, look }) => (
            <Strip key={t.trait} t={t} look={look} label={look.label} named={named} />
          ))}
        </div>
      </section>
    </div>
  )
}
