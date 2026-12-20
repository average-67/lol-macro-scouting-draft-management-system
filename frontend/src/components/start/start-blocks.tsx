import { usePageSearch } from '@/hooks/use-teams'

/** Start reads all games when the URL names no window; its links carry that window, so the page they open counts the same x/n. */
export function useStartSearch() {
  const search = usePageSearch()
  return { ...search, window: search.window ?? 'all' }
}
