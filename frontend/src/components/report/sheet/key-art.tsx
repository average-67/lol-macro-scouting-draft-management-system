import type { LadderStep } from '@/api/generated'
import { OnMap } from '@/components/objectives/firsts'
import { ChampionIcon, TileArt } from '@/components/shared/pictures/champion-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import type { KeyCard } from '@/components/start/key-tiles'
import { TONE } from '@/lib/game/tones'
import type { PlanKey } from '@/lib/report/keys'
import { cn } from '@/lib/utils'

const LEAST = 6
const DECIDES = 15

type LeadArtProps = { ladder: LadderStep[] }

function LeadArt({ ladder }: LeadArtProps) {
  const most = Math.max(1, ...ladder.map((s) => Math.abs(s.gold_diff ?? 0)))
  return (
    <span data-tone="gold" className="absolute inset-x-4 top-4 bottom-1/3 flex items-end gap-2">
      {ladder.map(({ minute, gold_diff }) => (
        <span
          key={minute}
          className={cn(
            'grow rounded-t-sm',
            (gold_diff ?? 0) < 0 ? 'bg-negative' : 'bg-tone',
            minute !== DECIDES && 'opacity-40',
          )}
          style={{ height: `${Math.max(LEAST, (100 * Math.abs(gold_diff ?? 0)) / most)}%` }}
        />
      ))}
    </span>
  )
}

const artOf = ({ champion, mark, ladder }: PlanKey) =>
  champion ? (
    <TileArt name={champion} />
  ) : ladder ? (
    <LeadArt ladder={ladder} />
  ) : (
    mark && <OnMap mark={mark} size="size-28" />
  )

const nextArtOf = ({ then, mark }: PlanKey) =>
  then ? (
    <ChampionIcon name={then} size={40} bare />
  ) : (
    mark && (
      <span data-tone={TONE[mark]} className="grid size-10 place-items-center">
        <Glyph name={mark} className="size-7 text-tone" />
      </span>
    )
  )

export const keyCards = (keys: PlanKey[]): KeyCard[] =>
  keys.map((x) => ({ ...x, art: artOf(x), nextArt: nextArtOf(x) }))
