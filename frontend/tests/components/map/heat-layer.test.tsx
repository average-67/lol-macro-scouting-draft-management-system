import { render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { HeatLayer } from '@/components/map/heat-layer'
import { HeatLegend } from '@/components/map/heat-legend'

afterEach(() => {
  vi.restoreAllMocks()
  delete document.documentElement.dataset.palette
  delete document.documentElement.dataset.contrast
  delete document.documentElement.dataset.motion
})

it('follows the colour settings at once, uses the heat ramp and the reduce motion switch', async () => {
  const paint = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: () => {},
    getImageData: () => ({ data: [0, 0, 0, 255] }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: paint,
    drawImage: () => {},
  } as never)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  const animate = vi.fn()
  HTMLCanvasElement.prototype.animate = animate
  const root = document.documentElement
  root.dataset.motion = 'reduce'
  const { container } = render(
    <div>
      <HeatLayer points={[{ u: 0.5, v: 0.5, w: 1 }]} max={1} />
      <HeatLegend max="3" unit="wards" />
    </div>,
  )
  expect(animate).not.toHaveBeenCalled()
  expect(container.innerHTML).toContain('var(--heat-1)')
  for (const key of ['palette', 'contrast']) {
    const before = paint.mock.calls.length
    root.dataset[key] = 'on'
    await Promise.resolve()
    expect(paint.mock.calls.length).toBeGreaterThan(before)
  }
})
