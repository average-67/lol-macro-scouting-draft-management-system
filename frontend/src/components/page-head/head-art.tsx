import { useEffect, useRef, useState } from 'react'
import { artUrl, COLLAGE } from '@/lib/game/head-art'

// ordered (Bayer) dither picks which PX cells show; each is the same DOT square
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const PX = 4
const DOT = 3

function ditherMask(el: HTMLElement) {
  const w = Math.ceil(el.clientWidth / PX)
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  if (!ctx || !w) return
  c.width = w * PX
  c.height = 4 * PX
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < w; x++) {
      const k = (x / w - 0.12) / 0.5
      if (k >= 1) ctx.fillRect(x * PX, y * PX, PX, PX)
      else if (BAYER[y * 4 + (x % 4)] / 16 < k) ctx.fillRect(x * PX, y * PX, DOT, DOT)
    }
  const mask = `url(${c.toDataURL()}) 0 0 / ${w * PX}px ${4 * PX}px repeat-y`
  el.style.mask = mask
  el.style.setProperty('-webkit-mask', mask)
}

const TINT = 'linear-gradient(90deg, black 15%, transparent 70%)'
const EDGE = 'inset 0 0 48px 12px rgb(var(--shadow-ink) / 0.75)'
const SEAM =
  'inset 14px 0 18px -10px rgb(var(--shadow-ink) / 0.8), inset -14px 0 18px -10px rgb(var(--shadow-ink) / 0.8)'
const SLICE_STAGGER_MS = 70

export function HeadArt() {
  const box = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const size = new ResizeObserver(() => ditherMask(el))
    size.observe(el)
    return () => size.disconnect()
  }, [])
  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-45 print:hidden"
    >
      <div className="absolute inset-0 flex">
        {COLLAGE.map((name, index) => (
          <div
            key={name}
            className={`${index < 3 ? '' : 'hidden md:block '}flex-1 bg-cover motion-safe:transition-[opacity,translate] motion-safe:duration-650 motion-safe:ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}
            style={{
              backgroundImage: artUrl(name),
              backgroundPosition: 'center 22%',
              transitionDelay: `${index * SLICE_STAGGER_MS}ms`,
              boxShadow: SEAM,
            }}
          />
        ))}
      </div>
      <div
        className="absolute inset-0 bg-brand mix-blend-color"
        style={{ maskImage: TINT, WebkitMaskImage: TINT }}
      />
      <div className="absolute inset-0" style={{ boxShadow: EDGE }} />
    </div>
  )
}
