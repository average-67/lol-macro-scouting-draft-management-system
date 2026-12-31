import type { AccuracyKind } from '@/api/generated'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { useAccuracyRow } from '@/hooks/data/use-accuracy'

type HoldsProps = { kind: AccuracyKind; label?: string }

export function Holds({ kind, label }: HoldsProps) {
  return <HoldsUp row={useAccuracyRow(kind)} label={label} />
}
