import type { Trait, TraitKey } from '@/api/generated'
import { GapBar, gapWidths } from '@/components/shared/charts/gap-list'
import { Holds } from '@/components/shared/cards/holds'
import { SubHead } from '@/components/shared/layout/block'
import { withLeague } from '@/components/shared/pictures/league'
import { greyClass } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import { fieldOf } from '@/lib/text/flags'
import { sampleText } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { atEdge } from './known-for'

type Look = { label: string; unit: string; digits: number; scale?: number; signed?: boolean }

const LEADS = [
  { of: 'cs', name: 'Creeps', digits: 1, least: 5 },
  { of: 'xp', name: 'Experience', digits: 0, least: 200 },
  { of: 'gold', name: 'Gold', digits: 0, least: 200 },
] as const
const MINUTES = [10, 15, 20] as const

const RATES: Partial<Record<TraitKey, Look>> = {
  cs_per_min_15: { label: 'Creeps per minute', unit: '', digits: 1 },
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

type StripProps = { t: Trait; look: Look; width: number; more: boolean; label?: string }

function Strip({ t, look, width, more, label }: StripProps) {
  const text = (v: number) => shown(v, look)
  const card = { title: look.label, count: sampleText(t.played), few: isSmall(t.played) }
  return (
    <div
      {...tipOn(card)}
      tabIndex={0}
      className={cn(
        '-m-1 min-w-0 rounded-sm p-1 focus-visible:outline-2 focus-visible:outline-ring',
        greyClass(t.played),
      )}
    >
      {label && <span className="font-medium">{label}</span>}
      <span role="img" aria-label={look.label} className="mb-1.5 block py-1">
        <GapBar width={width} more={more} small={isSmall(t.played)} />
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className="font-medium">{text(t.value)}</span>
        {!look.signed && (
          <span className="text-caption text-muted-foreground [&_svg]:size-3.25">
            {withLeague(`league ${text(t.league)}`)}
          </span>
        )}
        <span className="ml-2">
          #{t.rank}/{fieldOf(t)}
        </span>
        {atEdge(t) && <Holds kind={t.kind} />}
        <span className="count text-caption text-muted-foreground">{sampleText(t.played)}</span>
      </div>
    </div>
  )
}

const leadOf = (traits: Trait[], of: string, minute: number) =>
  traits.find((x) => x.trait === `${of}_diff_${minute}`)

function Leads({ traits }: { traits: Trait[] }) {
  const grid = 'grid grid-cols-3 gap-x-4 gap-y-1 @md:grid-cols-[6rem_repeat(3,minmax(0,1fr))]'
  return (
    <section aria-label="Against the lane opponent">
      <SubHead>Lead over the lane opponent</SubHead>
      <div className="grid gap-7">
        <div className={cn(grid, '-mb-4', 'font-medium')}>
          {MINUTES.map((m, i) => (
            <span key={m} className={i === 0 ? '@md:col-start-2' : undefined}>
              {m}:00
            </span>
          ))}
        </div>
        {LEADS.map(({ of, name, digits, least }) => {
          const row = MINUTES.map((m) => leadOf(traits, of, m))
          const widths = gapWidths(
            row.map((t) => ({ value: t?.value ?? 0, league: 0 })),
            least,
          )
          return (
            <div key={of} className={grid}>
              <span className="font-medium @max-md:col-span-full">{name}</span>
              {MINUTES.map((m, i) => {
                const t = row[i]
                const label = `${name} lead at ${m}:00`
                return t ? (
                  <Strip
                    key={m}
                    t={t}
                    look={{ label, unit: '', digits, signed: true }}
                    width={widths[i]}
                    more={t.value >= 0}
                  />
                ) : (
                  <span key={m}>—</span>
                )
              })}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function TraitList({ traits }: { traits: Trait[] }) {
  const rates = traits.flatMap((t) => {
    const look = RATES[t.trait]
    return look ? [{ t, look }] : []
  })
  const widths = gapWidths(rates.map(({ t }) => t))
  return (
    <div aria-label="Traits" className="grid gap-x-12 gap-y-6 @3xl:grid-cols-[3fr_2fr]">
      <Leads traits={traits} />
      <section aria-label="Over the game">
        <SubHead>Over the game</SubHead>
        <div className="grid grid-cols-2 gap-x-6 gap-y-7">
          {rates.map(({ t, look }, i) => (
            <Strip
              key={t.trait}
              t={t}
              look={look}
              label={look.label}
              width={widths[i]}
              more={t.value >= t.league}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
