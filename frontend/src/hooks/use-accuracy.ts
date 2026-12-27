import { once } from '@/lib/query/query'
import { type AccuracyKind, type AccuracyRow, useAccuracy } from '@/api/generated'
import { ok } from '@/lib/query/api'

/** The accuracy table, one cached query for the whole app (the numbers change only with an export). */
export function useAccuracyTable() {
  const q = useAccuracy(once)
  return { q, data: ok(q.data) }
}

/** One call's row, for the `Holds` badge; undefined while loading or when the kind has no row. */
export function useAccuracyRow(kind: AccuracyKind): AccuracyRow | undefined {
  return useAccuracyTable().data?.rows.find((r) => r.kind === kind)
}
