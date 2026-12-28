import { Bot, RotateCcw, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/use-series'
import { type Sides, SeriesSetup } from './series-setup'

/** Under the board: whether the opponent drafts itself, the series setup, undo and start over. */
export const RoomControls = ({ s, sides }: { s: Series; sides: Sides }) => (
  <div className="flex flex-wrap items-center gap-2 text-label @max-3xl:order-2 @max-3xl:p-3 @max-3xl:pt-0 @3xl:justify-end">
    {sides.onAuto && (
      <Button
        variant="outline"
        size="touch"
        aria-pressed={!!sides.auto}
        data-tip={`${sides.name(sides.them)} takes the first name of our list at each of its steps`}
        onClick={() => sides.onAuto?.(!sides.auto)}
        className="gap-2 aria-pressed:border-brand aria-pressed:bg-accent-tint"
      >
        <Bot aria-hidden className="size-4 text-faint" />
        {sides.name(sides.them)} drafts itself
      </Button>
    )}
    <SeriesSetup s={s} sides={sides} />
    <Button
      variant="outline"
      size="touch"
      aria-label="Undo"
      data-tip="Undo the last step"
      disabled={!s.started}
      onClick={sides.auto ? s.undoOurs : s.undo}
    >
      <Undo2 aria-hidden className="size-4" />
    </Button>
    <Button
      variant="outline"
      size="touch"
      aria-label="Start over"
      data-tip="Start the series over"
      disabled={!s.started}
      onClick={s.reset}
    >
      <RotateCcw aria-hidden className="size-4" />
    </Button>
  </div>
)
