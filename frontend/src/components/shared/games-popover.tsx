import { Popover } from 'radix-ui'
import { type PointerEvent, type ReactNode, useRef, useState } from 'react'
import type { GameItem } from '@/lib/text/game-items'
import { bubbleClass, CLOSE_DELAY_MS, OPEN_DELAY_MS, place } from './hint'

export type { GameItem }

export type GamesPopoverProps = {
  children: ReactNode
  items?: GameItem[]
  load?: () => Promise<GameItem[]>
  title?: string
  max?: number
}

/** A count that opens its games on hover (300 ms), focus or click. Give the list, or a loader run on first open. */
export function GamesPopover({
  children,
  items,
  load,
  title = 'Games behind this count',
  max = 12,
}: GamesPopoverProps) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState<GameItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const pinned = useRef(false)
  const asked = useRef(false)
  const pointer = useRef(false) // a mouse press focuses too; only keyboard focus opens
  const timer = useRef<number>(undefined)
  const list = items ?? loaded

  const show = (on: boolean) => {
    setOpen(on)
    if (!on) pinned.current = false
    if (on && !items && load && !asked.current) {
      asked.current = true
      setFailed(false)
      load().then(setLoaded, () => {
        asked.current = false
        setFailed(true)
      })
    }
  }
  const hover = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || pinned.current) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => show(on), on ? OPEN_DELAY_MS : CLOSE_DELAY_MS)
  }
  const rows = list?.filter((g) => !g.divider).length ?? 0
  const shown = (list ?? []).filter(
    (g, i, all) => g.divider || all.slice(0, i + 1).filter((x) => !x.divider).length <= max,
  )

  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Trigger asChild>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            if (pinned.current) return show(false)
            pinned.current = true
            show(true)
          }}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onPointerDown={() => (pointer.current = true)}
          onFocus={() => !pointer.current && show(true)}
          onBlur={() => {
            pointer.current = false
            if (!pinned.current) show(false)
          }}
          className="rounded-sm underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          role="dialog"
          aria-label={title}
          side="top"
          {...place}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          className={`${bubbleClass} max-h-72 overflow-y-auto`}
        >
          <ul className="grid gap-1">
            {failed ? (
              <li>Could not load the list</li>
            ) : !list ? (
              <li>Loading</li>
            ) : list.length === 0 ? (
              <li>none in this window</li>
            ) : (
              shown.map((g) =>
                g.divider ? (
                  <li
                    key={g.id}
                    className="flex items-center gap-2 text-faint"
                    aria-label={g.label}
                  >
                    <span className="h-px flex-1 bg-border" />
                    <span>{g.label}</span>
                    <span className="h-px flex-1 bg-border" />
                  </li>
                ) : (
                  <li key={g.id}>{g.label}</li>
                ),
              )
            )}
            {rows > max && <li className="text-faint">and {rows - max} more</li>}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
