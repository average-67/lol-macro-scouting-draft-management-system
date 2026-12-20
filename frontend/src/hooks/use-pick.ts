import { useNavigate } from '@tanstack/react-router'
import { usePageSearch } from './use-teams'

/** The picked champion (URL key `pick`); setting it keeps window, vs, side and the rest. */
export function usePick() {
  const search = usePageSearch()
  const navigate = useNavigate()
  const setPick = (v?: string) =>
    navigate({ to: '.', replace: true, search: { ...search, pick: v || undefined } })
  return {
    pick: search.pick,
    setPick,
    toggle: (v: string) => setPick(search.pick === v ? undefined : v),
  }
}
