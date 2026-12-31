import type { HistorySeries } from '@/api/generated'
import { Glyph } from '@/components/shared/pictures/glyph'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { cn } from '@/lib/utils'
import { FIRST } from '@/components/objectives/objective-data'

export const earlyRows = (early: HistorySeries['games'][number]['early']) =>
  early.map((e) => ({
    name: `First ${FIRST[e.first]}`,
    value: e.happened ? 'Theirs' : 'Not theirs',
    icon: (
      <span data-tone={TONE[e.first as GlyphName]} className="inline-flex">
        <Glyph
          name={e.first as GlyphName}
          className={cn('size-5', e.happened ? 'text-tone' : 'text-faint')}
        />
      </span>
    ),
  }))
