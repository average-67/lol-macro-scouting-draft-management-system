import type { Option, StepOptions } from '@/api/generated'

export const FIVE = 5

export function suggested(o: StepOptions): Option[] {
  const best = (o.role_order ?? []).flatMap((r) => o.options.find((x) => x.role === r) ?? [])
  const top = o.kind === 'pick' ? best.slice(0, FIVE) : []
  return [...top, ...o.options.filter((x) => !top.includes(x))].slice(0, FIVE)
}
