import { useMemo, useState } from 'react'
import { useChampions } from '@/api/generated'
import { cn } from '@/lib/utils'
import { ChampionIcon } from '../shared/champion-icon'

type ChampionPickerProps = {
  gone: Map<string, string>
  kind: 'ban' | 'pick'
  busy?: boolean
  onChoose: (champion: string) => void
}

export function ChampionPicker({ gone, kind, busy, onChoose }: ChampionPickerProps) {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const all = champs.data?.status === 200 ? champs.data.data : []
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
    const c = clean(t)
    return all
      .filter((x) => x.name.toLowerCase().includes(t) || clean(x.name).includes(c))
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(t)) - Number(a.name.toLowerCase().startsWith(t)) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 8)
  }, [q, all])
  const free = hits.flatMap((c, i) => (gone.has(c.name) ? [] : i))
  const at = free.includes(hi) ? hi : free[0]
  const move = (by: 1 | -1) => {
    const next = by > 0 ? free.find((i) => i > (at ?? -1)) : free.findLast((i) => i < (at ?? 0))
    if (next !== undefined) setHi(next)
  }
  const choose = (n: string) => {
    if (busy || gone.has(n)) return
    onChoose(n)
    setQ('')
    setHi(0)
  }
  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls="champion-hits"
        aria-activedescendant={at === undefined ? undefined : `champion-hit-${at}`}
        aria-label={`Find a champion to ${kind}`}
        value={q}
        placeholder={`Find a champion to ${kind}`}
        onChange={(e) => {
          setQ(e.target.value)
          setHi(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), move(1))
          else if (e.key === 'ArrowUp') (e.preventDefault(), move(-1))
          else if (e.key === 'Enter' && at !== undefined) choose(hits[at].name)
          else if (e.key === 'Escape') setQ('')
        }}
        className="w-full rounded-md border border-input bg-background px-3 py-2"
      />
      {hits.length > 0 && (
        <ul
          id="champion-hits"
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-3"
        >
          {hits.map((c, i) => {
            const why = gone.get(c.name)
            return (
              <li
                key={c.name}
                id={`champion-hit-${i}`}
                role="option"
                aria-selected={i === at}
                aria-disabled={!!why}
              >
                <button
                  type="button"
                  disabled={!!why}
                  onMouseEnter={() => setHi(i)}
                  onClick={() => choose(c.name)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left',
                    i === at && 'bg-accent',
                    why && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <ChampionIcon name={c.name} size={28} banned={!!why} />
                  <span className="flex-1">{c.name}</span>
                  {why && <span className="text-caption text-faint">{why}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
