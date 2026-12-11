import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { MapKind, MapLayer } from '@/api/generated'
import { useMaps } from '@/api/generated'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/maps')({ component: Maps })

// shortcut: one pinned Data Dragon version, same as champion icons.
const MAP_IMAGE = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/map/map11.png'

const KINDS: { value: MapKind; label: string; sub: string }[] = [
  { value: 'wards', label: 'Wards', sub: 'Where they place wards. Positions are estimated from control wards leaving the inventory.' },
  { value: 'kills', label: 'Kills', sub: 'Where their players get kills' },
  { value: 'deaths', label: 'Deaths', sub: 'Where their players die' },
]
const SIDES = [
  { value: 'all', label: 'Both sides' },
  { value: 'blue', label: 'Blue side' },
  { value: 'red', label: 'Red side' },
] as const

function Maps() {
  const { team, window } = Route.useSearch()
  const [kind, setKind] = useState<MapKind>('wards')
  const [side, setSide] = useState<(typeof SIDES)[number]['value']>('all')
  const q = useMaps(team, kind, { window })
  const m = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead games={m?.games}>
        <Pills options={KINDS} value={kind} onChange={setKind} />
        <Pills options={SIDES} value={side} onChange={setSide} />
      </PageHead>
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {m && (
        <Section title={KINDS.find((k) => k.value === kind)!.label} sub={KINDS.find((k) => k.value === kind)!.sub}>
          <div className="grid grid-cols-2 gap-6">
            <MapView title="Them" layer={m.team} games={m.games} side={side} />
            <MapView title="League" layer={m.league} games={m.league_games} side={side} />
          </div>
          <p className="mt-4 text-label text-faint">
            Dot area is spots per game in a map cell; only cells with 8+ spots are drawn. Blue and red are the side the team played on. The league is every team-game of the same leagues in this window.
          </p>
        </Section>
      )}
    </>
  )
}

function Pills<T extends string>({ options, value, onChange }: { options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-md border border-input p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn('rounded-[4px] px-2.5 py-0.5 text-label', value === o.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function MapView({ title, layer, games, side }: { title: string; layer: MapLayer; games: number; side: 'all' | 'blue' | 'red' }) {
  const ci = layer.columns.indexOf('count')
  const si = layer.columns.indexOf('side')
  const names = layer.names.side as string[]
  const dots = layer.rows.flatMap((row, i) => {
    const s = names[row[si]] as 'blue' | 'red'
    return side === 'all' || side === s ? [{ s, count: row[ci], u: layer.u?.[i] ?? 0, v: layer.v?.[i] ?? 0 }] : []
  })
  const total = dots.reduce((a, d) => a + d.count, 0)
  return (
    <figure>
      <figcaption className="mb-2 flex items-baseline justify-between">
        <span className="font-medium">{title}</span>
        <span className="xn">
          {total} spots in {games} games
        </span>
      </figcaption>
      <div className="relative aspect-square overflow-hidden rounded-lg bg-card">
        <img src={MAP_IMAGE} alt="Summoner's Rift map" className="size-full opacity-60" />
        {dots.map((d, i) => {
          const size = Math.max(5, Math.sqrt(d.count / games) * 45)
          return (
            <span
              key={i}
              title={`${d.count} spots in ${games} games, team on ${d.s} side`}
              className={cn('absolute -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70', d.s === 'blue' ? 'bg-side-1' : 'bg-side-2')}
              style={{ left: `${d.u * 100}%`, top: `${d.v * 100}%`, width: size, height: size }}
            />
          )
        })}
      </div>
    </figure>
  )
}
