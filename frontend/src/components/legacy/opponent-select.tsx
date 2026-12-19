import { useOpponentOff } from '@/hooks/page-scope'
import { OpponentField } from './team-picker'

export { useOpponentOff }

/** The "against" team of pages that compare two teams; lives in the URL as `opponent`. It opens the same team dialog as the sidebar, with teams that have no games in the window greyed. */
export function OpponentSelect() {
  return <OpponentField off={useOpponentOff()} />
}
