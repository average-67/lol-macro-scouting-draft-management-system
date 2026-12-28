import { useEffect, useEffectEvent } from 'react'

/** Long enough to see whose turn it is, and what the last step was. */
const PAUSE_MS = 900

/** Takes a step for the other team, once the board is ready for it. */
export function useTheirStep(step: string | undefined, take: () => void) {
  const now = useEffectEvent(take)
  useEffect(() => {
    if (!step) return
    const timer = setTimeout(() => now(), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [step])
}
