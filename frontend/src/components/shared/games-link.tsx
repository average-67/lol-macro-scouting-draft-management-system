import { useId, useState, type ReactNode } from 'react'
import type { GameItem } from '@/lib/text/game-items'

export type { GameItem }

type GamesLinkProps = {
  children: ReactNode
  items?: GameItem[]
  load?: () => Promise<GameItem[]>
}

// A number that opens the list of its maps or games below it. Give the list, or a loader run on first open.
export function GamesLink({ children, items, load }: GamesLinkProps) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState<GameItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const listId = useId()
  const list = items ?? loaded
  const toggle = () => {
    setOpen(!open)
    if (!open && !items && !loaded && load) {
      setFailed(false)
      load().then(setLoaded, () => setFailed(true))
    }
  }
  return (
    <span className="inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={toggle}
        className="underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        {children}
      </button>
      {open && (
        <ul id={listId} className="mt-1 text-label text-muted-foreground">
          {failed ? (
            <li>Could not load the list</li>
          ) : !list ? (
            <li>Loading</li>
          ) : list.length === 0 ? (
            <li>none in this window</li>
          ) : (
            list.map((g) =>
              g.divider ? (
                <li key={g.id} className="my-0.5 flex items-center gap-2" aria-label={g.label}>
                  <span className="h-px flex-1 bg-border" />
                  <span>{g.label}</span>
                  <span className="h-px flex-1 bg-border" />
                </li>
              ) : (
                <li key={g.id}>{g.label}</li>
              ),
            )
          )}
        </ul>
      )}
    </span>
  )
}
