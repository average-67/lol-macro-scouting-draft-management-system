import { useEffect, useEffectEvent } from 'react'

const PAUSE_MS = 900

export function useTheirStep(step: string | undefined, take: () => void) {
  const now = useEffectEvent(take)
  useEffect(() => {
    if (!step) return
    const timer = setTimeout(() => now(), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [step])
}
