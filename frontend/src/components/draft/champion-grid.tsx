import { Search } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import type { ChampionEntry, Role } from '@/api/generated'
import { Glyph } from '@/components/shared/glyph'
import { tipOn } from '@/lib/app/tips'
import { ROLES, SEATS } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { ChampionTile } from './champion-tile'

const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

type LanesProps = { lane: Role | ''; onLane: (lane: Role | '') => void }

/** The roles as marks: a second click shows every champion again. */
const Lanes = ({ lane, onLane }: LanesProps) => (
  <div role="group" aria-label="Role" className="flex gap-1">
    {SEATS.map((role) => (
      <button
        key={role}
        type="button"
        aria-label={ROLES[role]}
        aria-pressed={lane === role}
        {...tipOn(lane === role ? 'Show every role' : ROLES[role])}
        onClick={() => onLane(lane === role ? '' : role)}
        className={cn(
          'tap grid size-9 place-items-center rounded-md border-b-2 pointer-coarse:size-10 @lg:size-10 focus-visible:outline-2 focus-visible:outline-ring',
          lane === role
            ? 'border-brand bg-white/10 text-foreground'
            : 'border-transparent text-faint hover:text-foreground',
        )}
      >
        <Glyph name={role} className="size-[18px]" />
      </button>
    ))}
  </div>
)

type ChampionGridProps = {
  champions: ChampionEntry[]
  /** in place of the champions while there are none */
  missing?: ReactNode
  /** over the champions while nobody is searched for */
  children?: ReactNode
  gone: Map<string, string>
  chosen?: string
  onChoose: (champion: string) => void
  onLock: (champion: string) => void
}

/** Every champion, by name and role: a click chooses, a second one locks it in. */
export function ChampionGrid(props: ChampionGridProps) {
  const { champions, missing, children, gone, chosen, onChoose, onLock } = props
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
    <div className="@container flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Lanes lane={lane} onLane={setLane} />
        <label className="relative min-w-36 flex-1 @lg:max-w-60">
          <Search aria-hidden className="absolute top-3 left-3 size-4 text-faint" />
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
            className="h-10 w-full rounded-md border border-white/20 bg-black/40 pr-2 pl-9 text-label max-md:h-11"
          />
        </label>
      </div>
      {!q && children}
      <ul
        ref={grid}
        aria-label="Champions"
        onKeyDown={move}
        className="grid h-80 grid-cols-[repeat(auto-fill,minmax(76px,1fr))] content-start gap-x-2 gap-y-2 overflow-y-auto overscroll-contain pb-6 [mask-image:linear-gradient(black_calc(100%-32px),transparent)] lg:h-auto lg:min-h-0 lg:flex-1"
      >
        {shown.map(({ name, icon }) => (
          <li key={name}>
            <ChampionTile
              name={name}
              icon={icon}
              gone={gone.get(name)}
              chosen={name === chosen}
              tabIndex={name === at ? 0 : -1}
              onClick={() => take(name)}
            />
          </li>
        ))}
        {shown.length === 0 && (
          <li className="col-span-full py-4 text-center text-muted-foreground">
            {missing ?? `No champion with that name${lane && ' in this role'}.`}
          </li>
        )}
      </ul>
    </div>
  )
}
