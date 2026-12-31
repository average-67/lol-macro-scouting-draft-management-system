import { Bot, RotateCcw, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/use-series'
import { tipOn } from '@/lib/app/tips'
import { type Sides, SeriesSetup } from './series-setup'

/** Under the board: whether the opponent drafts itself, the series setup, undo and start over. */
export const RoomControls = ({ s, sides }: { s: Series; sides: Sides }) => (
  <div className="flex flex-wrap items-center gap-2 text-label max-lg:order-2 max-lg:p-3 max-lg:pt-0 lg:justify-end">
    {sides.onAuto && (
      <Button
        variant="outline"
        size="touch"
        aria-pressed={!!sides.auto}
        {...tipOn(
          `${sides.name(sides.them)} takes the first name of our list at each of its steps`,
        )}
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
      {...tipOn('Undo the last step')}
      disabled={!s.started}
      onClick={sides.auto ? s.undoOurs : s.undo}
    >
      <Undo2 aria-hidden className="size-4" />
    </Button>
    <Button
      variant="outline"
      size="touch"
      aria-label="Start over"
      {...tipOn('Start the series over')}
      disabled={!s.started}
      onClick={s.reset}
    >
      <RotateCcw aria-hidden className="size-4" />
    </Button>
  </div>
)
