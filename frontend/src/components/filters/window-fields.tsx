import { FilterChip } from './filter-chip'
import { Control, type PanelProps } from './filter-panel'
import { chip } from './filter-portal'
import { Options } from './select'
import { type WindowParts, windowChipSpecs, windowParts } from './window-parts'

type WindowProps = { p: PanelProps }

function PatchControls({ p, w }: WindowProps & { w: WindowParts }) {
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

function AllGames({ p, w }: WindowProps & { w: WindowParts }) {
  const { all } = w
  if (!all) return null
  const on = p.window === all.value
  return (
    <div>
      <span className="wipe-in text-label text-muted-foreground">Window</span>
      <button
        type="button"
        aria-pressed={on}
        onClick={() => p.onWindow(all.value)}
        className={chip(on)}
      >
        All games
      </button>
    </div>
  )
}

export function WindowControls({ p }: WindowProps) {
  const w = windowParts(p)
  const patched = w.patches.length > 0
  return (
    <>
      <AllGames p={p} w={w} />
      {w.season.choices.length > 0 && <Control f={w.season} />}
      {w.event.choices.length > 0 && <Control f={w.event} />}
      {patched && <Control f={w.from} />}
      {patched && w.cur.from && <Control f={w.to} />}
    </>
  )
}

export function WindowChips({ p }: WindowProps) {
  const { w, chips } = windowChipSpecs(p)
  return chips.map((c) => (
    <FilterChip
      key={c.key}
      rank={c.key}
      label={c.label.toLowerCase()}
      text={`${c.label}: ${c.text}`}
      idle={c.text === 'Any' && !c.changed}
      wide={!c.field}
      remove={c.changed ? c.reset : undefined}
      removeLabel={`Reset ${c.label.toLowerCase()}`}
    >
      {c.field ? <Options f={c.field} done={() => {}} /> : <PatchControls p={p} w={w} />}
    </FilterChip>
  ))
}
