export const TINT = {
  blue: 'bg-[color-mix(in_srgb,var(--side-1)_10%,var(--card))]',
  red: 'bg-[color-mix(in_srgb,var(--side-2)_10%,var(--card))]',
}
export const TOP = { blue: 'border-t-side-1', red: 'border-t-side-2' }
export const TEXT = {
  blue: 'text-[color-mix(in_srgb,var(--side-1)_65%,var(--foreground))]',
  red: 'text-[color-mix(in_srgb,var(--side-2)_65%,var(--foreground))]',
}
export const LINE = { blue: 'border-side-1', red: 'border-side-2' }
export const FILL = { blue: 'bg-side-1', red: 'bg-side-2' } as const
