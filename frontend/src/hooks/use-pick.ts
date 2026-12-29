import { useNavigate } from '@tanstack/react-router'
import { usePageSearch } from './use-teams'

type PickKey = 'pick' | 'item' | 'player' | 'area' | 'cell' | 'show' | 'step' | 'league' | 'patch'

/** The picked champion (URL key `pick`), item, player or place on the map; setting it keeps window, vs, side and the rest. */
export function usePick(key: PickKey = 'pick') {
  const search = usePageSearch()
  const navigate = useNavigate()
  const setPick = (v?: string) =>
    navigate({ to: '.', replace: true, search: { ...search, [key]: v || undefined } })
  return {
    pick: search[key],
    setPick,
    toggle: (v: string) => setPick(search[key] === v ? undefined : v),
  }
}
