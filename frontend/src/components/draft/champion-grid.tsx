import { Search } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import type { ChampionEntry, Role } from '@/api/generated'
import { Seg } from '@/components/shared/layout'
import { DDRAGON } from '@/components/shared/champion-icon'
import { ROLES, SEATS } from '@/lib/draft/series'
import { cn } from '@/lib/utils'

const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

const LANES = [['', 'All'], ...SEATS.map((r) => [r, ROLES[r]] as const)] as const

type ChampionGridProps = {
  champions: ChampionEntry[]
  /** in place of the champions while there are none */
  missing?: ReactNode
  gone: Map<string, string>
  chosen?: string
  onChoose: (champion: string) => void
  onLock: (champion: string) => void
}

/** Every champion, by name and role: a click chooses, a second one locks it in. */
export function ChampionGrid({
  champions,
  missing,
  gone,
  chosen,
  onChoose,
  onLock,
}: ChampionGridProps) {
  const [q, setQ] = useState('')
  const [lane, setLane] = useState<Role | ''>('')
  const grid = useRef<HTMLUListElement>(null)
  const shown = useMemo(() => {
    const word = clean(q)
    return champions
      .filter((c) => clean(c.name).includes(word) && (!lane || c.roles.includes(lane)))
      .sort(
        (a, b) => Number(clean(b.name).startsWith(word)) - Number(clean(a.name).startsWith(word)),
      )
  }, [champions, q, lane])
  const free = shown.filter((c) => !gone.has(c.name))
  const at = free.some((c) => c.name === chosen) ? chosen : free[0]?.name
  const take = (name: string) => {
    if (name !== chosen) return onChoose(name)
    onLock(name)
    setQ('')
  }
  const move = (e: KeyboardEvent) => {
    const wide = getComputedStyle(grid.current!).gridTemplateColumns.split(' ').length
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[e.key]
    if (!by) return
    e.preventDefault()
    const all = [...grid.current!.querySelectorAll('button')]
    let i = all.indexOf(document.activeElement as HTMLButtonElement) + by
    while (all[i]?.disabled) i += Math.sign(by)
    all[i]?.focus()
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-40 flex-1">
          <Search aria-hidden className="absolute top-2 left-2.5 size-4 text-faint" />
          <input
            type="search"
            aria-label="Find a champion"
            placeholder="Find a champion"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !free[0]) return
              e.preventDefault()
              take(at!)
            }}
            className="h-8 w-full rounded-md border border-input bg-background pr-2 pl-8 text-label"
          />
        </label>
        <Seg label="Role" value={lane} options={LANES} onChange={setLane} />
      </div>
      <ul
        ref={grid}
        aria-label="Champions"
        onKeyDown={move}
        className="mt-2 grid h-[236px] grid-cols-[repeat(auto-fill,minmax(44px,1fr))] content-start gap-1.5 overflow-y-auto p-1"
      >
        {shown.map(({ name, icon }) => {
          const why = gone.get(name)
          return (
            <li key={name}>
              <button
                type="button"
                aria-label={why ? `${name}, ${why.toLowerCase()}` : name}
                aria-pressed={name === chosen}
                disabled={!!why}
                tabIndex={name === at ? 0 : -1}
                data-tip={why ? `${name}\n${why}` : name}
                onClick={() => take(name)}
                className={cn(
                  'block aspect-square w-full overflow-hidden rounded-md bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                  why ? 'opacity-30 grayscale' : 'hover:outline-2 hover:outline-brand',
                  name === chosen && 'outline-3 outline-brand',
                )}
              >
                <img src={`${DDRAGON}/${icon}.png`} alt="" loading="lazy" className="size-full" />
              </button>
            </li>
          )
        })}
        {shown.length === 0 && (
          <li className="col-span-full py-4 text-center text-muted-foreground">
            {missing ?? `No champion with that name${lane && ' in this role'}.`}
          </li>
        )}
      </ul>
    </div>
  )
}
