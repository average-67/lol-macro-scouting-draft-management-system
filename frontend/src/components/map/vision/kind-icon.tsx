import { Skull } from 'lucide-react'
import { MapKind } from '@/api/generated'
import { Glyph } from '@/components/shared/pictures/glyph'
import type { GlyphName } from '@/lib/game/glyphs'

const GLYPH: Partial<Record<MapKind, GlyphName>> = {
  [MapKind.wards]: 'ward',
  [MapKind.kills]: 'sword',
  [MapKind.jungler]: 'jungle',
  [MapKind.jungler_kills]: 'sword',
}

export const KindIcon = ({ kind }: { kind: MapKind }) => {
  const name = GLYPH[kind]
  return name ? <Glyph name={name} className="size-4.5" /> : <Skull aria-hidden strokeWidth={2.5} />
}
