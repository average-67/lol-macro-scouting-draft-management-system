import {
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Seg } from '@/components/shared/layout'
import { cn } from '@/lib/utils'

/** The view of a map, in fractions of the frame: a map point (u, v) sits at (u * s + tx, v * s + ty). */
export type ZoomView = { s: number; tx: number; ty: number }
/** A named place to zoom to: its centre in map units (0..1, u across, v down). */
export type MapArea = { name: string; u: number; v: number }
const AREA_ZOOM = 2
const HOME: ZoomView = { s: 1, tx: 0, ty: 0 }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** The view that centres an area at AREA_ZOOM, held inside the map; no area, the whole map. */
function viewOf(area?: MapArea): ZoomView {
  if (!area) return HOME
  const s = AREA_ZOOM
  return { s, tx: clamp(0.5 - area.u * s, 1 - s, 0), ty: clamp(0.5 - area.v * s, 1 - s, 0) }
}

/** Zoom by named area. `shared` is a [name, set] pair from the page, so maps side by side zoom together. */
export function useMapZoom(
  areas: MapArea[] = [],
  shared?: [string | undefined, (name?: string) => void],
) {
  const frame = useRef<HTMLDivElement>(null)
  const own = useState<string>()
  const [area, setArea] = shared ?? own
  const view = viewOf(areas.find((a) => a.name === area))
  const [detail, setDetail] = useState(1)
  // the heat canvas repaints at the settled zoom, after the glide
  useEffect(() => {
    const t = setTimeout(() => setDetail(view.s), 260)
    return () => clearTimeout(t)
  }, [view.s])
  return {
    frame,
    view,
    detail,
    areas,
    area: areas.some((a) => a.name === area) ? area : undefined,
    setArea,
    /** Screen fractions (0..1 of the frame) to map u, v. */
    toMap: (fx: number, fy: number) => ({ u: (fx - view.tx) / view.s, v: (fy - view.ty) / view.s }),
    /** Map u, v to screen fractions of the frame. */
    toScreen: (u: number, v: number) => ({ fx: u * view.s + view.tx, fy: v * view.s + view.ty }),
    /** The map u, v under a pointer event. */
    at(e: { clientX: number; clientY: number }) {
      const r = frame.current!.getBoundingClientRect()
      return this.toMap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    },
  }
}
export type MapZoom = ReturnType<typeof useMapZoom>

const WHOLE = 'Whole map'

/** "Whole map" and every named area; the pressed one is the view shown. */
export function AreaButtons({
  zoom,
  className,
}: {
  zoom: Pick<MapZoom, 'areas' | 'area' | 'setArea'>
  className?: string
}) {
  if (zoom.areas.length === 0) return null
  return (
    <div className={cn('mb-2 print:hidden', className)}>
      <Seg
        label="Area"
        value={zoom.area ?? WHOLE}
        options={[WHOLE, ...zoom.areas.map((a) => a.name)].map((a) => [a, a] as const)}
        onChange={(a) => zoom.setArea(a === WHOLE ? undefined : a)}
      />
    </div>
  )
}

type Ui = 'always' | 'hover' | 'none'

/**
 * The square frame of a map. Children draw in the zoomed layer (map units, 0..1); `overlay` draws in
 * screen space on top (labels, tooltips) and is never scaled. The area buttons above it zoom; `ui` other than 'always' (small maps) hides them.
 */
export function ZoomFrame({
  zoom,
  label,
  ui = 'always',
  overlay,
  children,
  className,
  ...rest
}: {
  zoom: MapZoom
  label: string
  ui?: Ui
  overlay?: ReactNode
} & HTMLAttributes<HTMLDivElement>) {
  const { frame, view } = zoom
  return (
    <div>
      {ui === 'always' && <AreaButtons zoom={zoom} />}
      <div
        ref={frame}
        role="group"
        aria-label={`${label}. Zoom with the buttons above the map: Whole map or a named area.`}
        {...rest}
        className={cn('group/map relative isolate overflow-hidden', className)}
      >
        <div
          className="absolute inset-0 origin-top-left [transform:translate(var(--tx),var(--ty))_scale(var(--s))] motion-safe:transition-transform motion-safe:duration-250 print:[--s:1]! print:[--tx:0%]! print:[--ty:0%]!"
          style={
            {
              '--s': view.s,
              '--tx': `${view.tx * 100}%`,
              '--ty': `${view.ty * 100}%`,
            } as CSSProperties
          }
        >
          {children}
        </div>
        <div className="pointer-events-none absolute inset-0">{overlay}</div>
      </div>
    </div>
  )
}
