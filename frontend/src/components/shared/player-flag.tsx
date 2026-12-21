import { useState } from 'react'
import { usePlaces } from '@/hooks/use-player-places'
import { countryName, playerCountry } from '@/lib/game/flags'

/** The flag of a player's country before their handle; nothing when unknown or hidden. */
export function PlayerFlag({
  handle,
  className = '',
}: {
  handle?: string | null
  className?: string
}) {
  const [missing, setMissing] = useState<string>()
  const code = playerCountry(usePlaces()?.players, handle)
  if (!code || code === missing) return null
  const name = countryName(code)
  return (
    <img
      src={`/flags/${code}.svg`}
      alt={name}
      title={name}
      width={16}
      height={12}
      onError={() => setMissing(code)}
      className={`mr-1.5 inline-block h-3 w-4 rounded-[2px] align-baseline ${className}`}
    />
  )
}

/** A country flag at data size, for filter rows. */
export function Flag({ code }: { code: string }) {
  return (
    <img
      src={`/flags/${code}.svg`}
      alt=""
      onError={(e) => {
        e.currentTarget.hidden = true
      }}
      width={16}
      height={12}
      className="inline-block h-3 w-4 rounded-[2px] object-cover align-baseline"
    />
  )
}
