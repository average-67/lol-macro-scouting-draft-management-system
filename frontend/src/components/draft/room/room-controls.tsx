import { Bot, RotateCcw, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/data/use-series'
import { tipOn } from '@/lib/app/tips/tips'
import { type Sides, SeriesSetup } from './series-setup'

export const RoomControls = ({ s, sides }: { s: Series; sides: Sides }) => (
  <div className="flex flex-wrap items-center gap-2 text-label max-xl:order-2 max-xl:p-3 max-xl:pt-0 xl:justify-end">
    {sides.onAuto && (
      <Button
        variant="outline"
        size="touch"
        aria-pressed={!!sides.auto}
        {...tipOn(
          `Bans and picks for ${sides.name(sides.them)}: the first name of our list at each step`,
        )}
        onClick={() => sides.onAuto?.(!sides.auto)}
        className="gap-2 aria-pressed:border-brand aria-pressed:bg-accent-tint"
      >
        <Bot aria-hidden className="size-4 text-faint" />
        Bot pick
      </Button>
    )}
    <SeriesSetup s={s} sides={sides} />
    <span className="flex gap-2">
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
    </span>
  </div>
)
