import type { HistorySeries } from '@/api/generated'
import { LoadingArt } from '@/components/shared/champion-icon'

type SeriesArtProps = { s: HistorySeries; className?: string }

export const SeriesArt = ({ s, className }: SeriesArtProps) => {
  const pick = s.games.at(-1)?.picks[0]
  return pick ? <LoadingArt name={pick} className={className} /> : null
}
