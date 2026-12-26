import type { AccuracyKind } from '@/api/generated'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRow } from '@/hooks/use-accuracy'

export function Holds({ kind }: { kind: AccuracyKind }) {
  return <HoldsUp row={useAccuracyRow(kind)} />
}
