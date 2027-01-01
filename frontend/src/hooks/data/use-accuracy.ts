import { once } from '@/lib/query/query'
import { type AccuracyKind, type AccuracyRow, useAccuracy } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useAccuracyTable() {
  const q = useAccuracy(once)
  return { q, data: ok(q.data) }
}

export function useAccuracyRow(kind: AccuracyKind): AccuracyRow | undefined {
  return useAccuracyTable().data?.rows.find((r) => r.kind === kind)
}
