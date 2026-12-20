import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { usePageSearch } from '@/hooks/use-teams'

/** Start's blocks: what has too little data is listed last. */

/** Start reads all games when the URL names no window; its links carry that window, so the page they open counts the same x/n. */
export function useStartSearch() {
  const search = usePageSearch()
  return { ...search, window: search.window ?? 'all' }
}

/** A block with too little data in this window: what it is, why, and one button that may fix it. */
export type Gap = { title: string; reason: string; fix?: { label: string; run: () => void } }
const Gaps = createContext<(key: string, gap?: Gap) => void>(() => {})

/** Reports a block as empty (or, with no gap, as filled): it then leaves its place and is listed under "Not enough data yet". */
export function useGap(key: string, gap?: Gap) {
  const report = useContext(Gaps)
  const reason = gap ? `${gap.title}|${gap.reason}|${gap.fix?.label ?? ''}` : ''
  // the fix runs the latest callback, so a click never brings back filters changed since the gap was listed
  const latest = useRef(gap)
  latest.current = gap
  useEffect(() => {
    report(
      key,
      gap && {
        ...gap,
        fix: gap.fix && { label: gap.fix.label, run: () => latest.current?.fix?.run() },
      },
    )
    return () => report(key)
  }, [key, reason]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Collects the empty blocks of its children and lists them after them, collapsed, each with its reason and fix. */
export function GapList({ children }: { children: ReactNode }) {
  const [gaps, setGaps] = useState<Record<string, Gap>>({})
  const report = useCallback((key: string, gap?: Gap) => {
    setGaps((g) => {
      if (!gap && !(key in g)) return g
      const next = { ...g }
      if (gap) next[key] = gap
      else delete next[key]
      return next
    })
  }, [])
  const list = Object.entries(gaps)
  return (
    <Gaps.Provider value={report}>
      {children}
      {list.length > 0 && (
        <details
          data-attn="not-enough"
          className="mt-8 rounded-lg border border-border bg-card p-4"
        >
          <summary className="cursor-pointer text-section font-semibold">
            Not enough data yet ({list.length})
          </summary>
          <p className="mt-1 text-label text-faint">
            Each needs more games in this window; the button beside it widens the window where that
            helps.
          </p>
          <ul className="mt-3 divide-y divide-border">
            {list.map(([key, g]) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="font-medium">{g.title}</span>
                  <span className="block text-label text-muted-foreground">{g.reason}</span>
                </span>
                {g.fix && (
                  <button
                    type="button"
                    onClick={g.fix.run}
                    className="rounded-md border border-border px-3 py-1.5 text-label font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {g.fix.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Gaps.Provider>
  )
}
