import { fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MapPanel } from '@/components/map/map-explorer'

it('lets go of the pinned place on Escape, wherever the mouse is', () => {
  const onPin = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  render(
    <MapPanel
      image="/rift.webp"
      alt="Map"
      title="Wards"
      grid={20}
      cells={[{ id: 5, u: 0.5, v: 0.5, count: 4, perGame: 1, games: 4 }]}
      games={4}
      mode="density"
      max={1}
      noun="wards"
      otherLabel="League"
      hover={null}
      pinned={5}
      onHover={() => {}}
      onPin={onPin}
    />,
  )
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(onPin).toHaveBeenCalledExactlyOnceWith(5)
})
