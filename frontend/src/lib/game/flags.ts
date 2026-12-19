import type { PlayerPlacesOutPlayers } from '@/api/generated'

/** Countries whose flag is never shown (ISO 3166-1 alpha-2, lowercase). Change here only. */
export const HIDDEN_COUNTRIES: string[] = ['ru', 'by']

const names = new Intl.DisplayNames('en', { type: 'region' })

/** Lowercase ISO2 of a player's country, or undefined when unknown or hidden. */
export function playerCountry(
  places: PlayerPlacesOutPlayers | undefined,
  handle?: string | null,
): string | undefined {
  const code = handle ? places?.[handle.trim().toLowerCase()]?.country?.toLowerCase() : undefined
  return code && !HIDDEN_COUNTRIES.includes(code) ? code : undefined
}

export function countryName(code: string): string {
  return names.of(code.toUpperCase()) ?? code.toUpperCase()
}
