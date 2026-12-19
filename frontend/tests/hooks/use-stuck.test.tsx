import { act, render } from '@testing-library/react'
import { useRef } from 'react'
import { expect, it, vi } from 'vitest'
import { useStuck } from '@/hooks/use-stuck'

type Entry = { intersectionRatio: number; boundingClientRect: { top: number } }
let fire: (e: Entry) => void = () => {}

function Probe() {
  const ref = useRef<HTMLElement>(null)
  const stuck = useStuck(ref)
  return <section ref={ref} data-stuck={stuck || undefined} style={{ top: '12px' }} />
}

it('marks the section stuck once it is cut off at its top offset and clears it after', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (e: Entry[]) => void) {
        fire = (e) => cb([e])
      }
      observe() {}
      disconnect() {}
    },
  )
  const { container } = render(<Probe />)
  const el = container.querySelector('section')!
  expect(el.hasAttribute('data-stuck')).toBe(false)
  act(() => fire({ intersectionRatio: 0.9, boundingClientRect: { top: 12 } }))
  expect(el.hasAttribute('data-stuck')).toBe(true)
  act(() => fire({ intersectionRatio: 0.9, boundingClientRect: { top: 200 } }))
  expect(el.hasAttribute('data-stuck')).toBe(false)
  act(() => fire({ intersectionRatio: 1, boundingClientRect: { top: 12 } }))
  expect(el.hasAttribute('data-stuck')).toBe(false)
})
