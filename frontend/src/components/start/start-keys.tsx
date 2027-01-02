import { useEconomy, useObjectives, usePlayers } from '@/api/generated'
import { keyCards } from '@/components/report/sheet/key-art'
import { ok } from '@/lib/query/api'
import { planKeys } from '@/lib/report/keys'
import { KeyTiles } from './key-tiles'

type StartKeysProps = { team: string; window: string; vs?: string }

export function StartKeys({ team, window, vs }: StartKeysProps) {
  const players = ok(usePlayers(team, { window }).data)?.players
  const objectives = ok(useObjectives(team, { window }).data)
  const economy = ok(useEconomy(team, { window }).data)
  if (!players || !objectives || !economy) return null
  const keys = planKeys({ players }, { objectives, economy })
  return <KeyTiles team={team} window={window} vs={vs} keys={keyCards(keys)} />
}
