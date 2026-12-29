import { useMatches } from '@tanstack/react-router'
import { useCarry } from '@/lib/nav/carry'
import { usePageSearch } from './use-teams'

export function useCarriedSearch(team?: string, shown = false) {
  const search = usePageSearch()
  const { vs } = useCarry()
  const takes = useMatches({ select: (m) => Object.keys(m.at(-1)?.search ?? {}) })
  const opponent = shown && takes.includes('vs') ? search.vs : (search.vs ?? vs)
  return { ...search, vs: opponent === team ? undefined : opponent }
}
