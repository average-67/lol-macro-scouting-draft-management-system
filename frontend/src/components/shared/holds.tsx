import type { AccuracyKind } from '@/api/generated'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRow } from '@/hooks/use-accuracy'

type HoldsProps = { kind: AccuracyKind; label?: string }

export function Holds({ kind, label }: HoldsProps) {
  return <HoldsUp row={useAccuracyRow(kind)} label={label} />
}
