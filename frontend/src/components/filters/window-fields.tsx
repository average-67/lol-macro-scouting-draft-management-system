import { Control, FilterChip, type PanelProps, Pick } from './filter-panel'
import { Options } from './select'
import { type WindowParts, lastChoices, lastN, windowChipSpecs, windowParts } from './window-parts'

function PatchControls({ p, w }: { p: PanelProps; w: WindowParts }) {
  const isDefault = p.window === p.defaultWindow
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <Control f={w.from} />
      {w.cur.from && <Control f={w.to} />}
      {p.defaultWindow && !isDefault && (
        <button
          type="button"
          onClick={() => p.onWindow(p.defaultWindow!)}
          className="text-label text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Back to the default patch
        </button>
      )}
      {isDefault && (
        <span className="text-caption text-faint">Default: the latest patch with enough games</span>
      )}
    </div>
  )
}

export function WindowControls({ p }: { p: PanelProps }) {
  const w = windowParts(p)
  const patched = w.patches.length > 0
  return (
    <>
      {w.season.choices.length > 0 && <Control f={w.season} />}
      {patched && <Control f={w.from} />}
      {patched && w.cur.from && <Control f={w.to} />}
    </>
  )
}

export function WindowChips({ p }: { p: PanelProps }) {
  const { w, chips } = windowChipSpecs(p)
  return chips.map((c) => (
    <FilterChip
      key={c.key}
      label={c.label.toLowerCase()}
      text={`${c.label}: ${c.text}`}
      idle={c.text === 'Any' && !c.changed}
      wide={c.wide}
      remove={c.changed ? c.reset : undefined}
      removeLabel={`Reset ${c.label.toLowerCase()}`}
    >
      {c.key === 'season' ? (
        <Options f={w.season} done={() => {}} />
      ) : (
        <PatchControls p={p} w={w} />
      )}
    </FilterChip>
  ))
}

export function QuickWindows({ p }: { p: PanelProps }) {
  const all = p.windows.find((w) => w.kind === 'all')
  const last = lastChoices(p).filter((c) => lastN(c.value) >= 10)
  if (!all && last.length === 0) return null
  return (
    <li className="shrink-0">
      <div role="group" aria-label="Recent games" className="relative flex items-center gap-1">
        {all && (
          <Pick
            solo
            c={{ value: all.value, label: 'All games' }}
            on={p.window === all.value || !!all.also?.includes(p.window)}
            onPick={() => p.onWindow(all.value)}
          />
        )}
        {last.map((w) => (
          <Pick
            key={w.value}
            solo
            c={w}
            on={p.window === w.value}
            onPick={() => p.onWindow(w.value)}
          />
        ))}
      </div>
    </li>
  )
}

export function AllGames({ p }: { p: PanelProps }) {
  const all = p.windows.find((w) => w.kind === 'all')
  if (!all) return null
  return (
    <div>
      <span className="wipe-in text-label text-muted-foreground">Window</span>
      <Pick
        solo
        c={{
          value: all.value,
          label: 'All games',
          note: all.count === undefined ? undefined : `${all.count} ${p.unit}`,
        }}
        on={p.window === all.value || !!all.also?.includes(p.window)}
        onPick={() => p.onWindow(all.value)}
      />
    </div>
  )
}
