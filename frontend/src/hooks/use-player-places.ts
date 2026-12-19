import { usePlayerPlaces } from '@/api/generated'
import { ok } from '@/lib/query/api'

export const usePlaces = () => ok(usePlayerPlaces({ query: { staleTime: Infinity } }).data)
