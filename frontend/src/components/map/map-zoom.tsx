import {
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'
import { type MapArea, WHOLE_VIEW } from '@/lib/map/zoom'
import { useZoomPan, ZoomBar } from './zoom-pan'
import { cn } from '@/lib/utils'

export function useMapZoom() {
  const frame = useRef<HTMLDivElement>(null)
  const [view, setView] = useState(WHOLE_VIEW)
  const [detail, setDetail] = useState(1)
  useEffect(() => {
    const t = setTimeout(() => setDetail(view.s), 260)
    return () => clearTimeout(t)
  }, [view.s])
  return {
    frame,
    view,
    setView,
    detail,
    toScreen: (u: number, v: number) => ({ fx: u * view.s + view.tx, fy: v * view.s + view.ty }),
    at(e: { clientX: number; clientY: number }) {
      const r = frame.current!.getBoundingClientRect()
      return {
        u: ((e.clientX - r.left) / r.width - view.tx) / view.s,
        v: ((e.clientY - r.top) / r.height - view.ty) / view.s,
      }
    },
  }
}

type ZoomFrameProps = {
  zoom: ReturnType<typeof useMapZoom>
  areas: MapArea[]
  label: string
  overlay?: ReactNode
} & HTMLAttributes<HTMLDivElement>

export function ZoomFrame({
  zoom,
  areas,
  label,
  overlay,
  children,
  className,
  ...rest
}: ZoomFrameProps) {
  const { frame, view, setView } = zoom
  const gestures = useZoomPan(frame, view.s > 1, setView)
  return (
    <div>
      <div
        ref={frame}
        role="group"
        aria-label={label}
        {...gestures}
        {...rest}
        className={cn('floor marks relative isolate overflow-hidden', className)}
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
        <div className="pointer-events-none absolute inset-0 print:hidden">{overlay}</div>
      </div>
      <ZoomBar areas={areas} view={view} set={setView} />
    </div>
  )
}
