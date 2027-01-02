import { LoadingArt } from '@/components/shared/pictures/champion-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import type { KeyCard } from '@/components/start/key-tiles'
import { TONE } from '@/lib/game/tones'
import type { PlanKey } from '@/lib/report/keys'

const artOf = ({ champion, mark }: PlanKey) =>
  champion ? <LoadingArt name={champion} /> : mark && <Glyph name={mark} className="text-tone" />

export const keyCards = (keys: PlanKey[]): KeyCard[] =>
  keys.map((x) => ({ ...x, art: artOf(x), tone: x.mark && TONE[x.mark] }))
