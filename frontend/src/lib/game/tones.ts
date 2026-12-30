import type { GlyphName } from './glyphs'

export const TONES = ['gold', 'orange', 'pink', 'violet', 'blue', 'cyan', 'green'] as const
export type Tone = (typeof TONES)[number]

/** The colour of a tile comes from its mark, so one subject has one colour on every page. */
export const TONE: Record<GlyphName, Tone> = {
  turret: 'blue',
  dragon: 'orange',
  herald: 'violet',
  grubs: 'violet',
  inhibitor: 'blue',
  nexus: 'gold',
  baron: 'violet',
  ward: 'cyan',
  gold: 'gold',
  sword: 'orange',
  ban: 'pink',
  potion: 'blue',
  level: 'green',
  camp: 'green',
  top: 'violet',
  jungle: 'green',
  mid: 'violet',
  bot: 'violet',
  support: 'pink',
  crown: 'violet',
  star: 'violet',
}
