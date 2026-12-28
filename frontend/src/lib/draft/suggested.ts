import type { Option, StepOptions } from '@/api/generated'

const FIVE = 5

/** The five names shown for a step: the best of each open role first, then the next best. */
export function suggested(o: StepOptions): Option[] {
  const best = (o.role_order ?? []).flatMap((r) => o.options.find((x) => x.role === r) ?? [])
  const top = o.kind === 'pick' ? best.slice(0, FIVE) : []
  return [...top, ...o.options.filter((x) => !top.includes(x))].slice(0, FIVE)
}
