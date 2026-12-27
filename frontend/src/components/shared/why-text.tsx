import type { Option, Why, WhyCode } from '@/api/generated'
import { gamesLine, tip } from '@/lib/stats/tip'
import { Share as ShareText } from './share'

function reason(w: Why) {
  const phase = w.phase ? `phase ${w.phase}` : 'any phase'
  const text: Record<WhyCode, string> = {
    player_plays: `${w.subject} plays it:`,
    enemy_answers: `Teams pick it into ${w.subject}:`,
    pair_with: `Picked beside ${w.subject}:`,
    team_picks_phase: `This team picks it in ${phase}:`,
    team_bans_phase: `This team bans it in ${phase}:`,
    league_picks_role: 'The league picks it in this role:',
    league_bans_phase: `The league bans it in ${phase}:`,
    banned_against_opponent: 'Teams ban it against the other team in phase 1:',
    team_banned_versus: 'This team bans it against this opponent in phase 1:',
    in_player_pool: `${w.subject} plays it:`,
    banned_against_us: 'Banned against this team in phase 1:',
    league_priority: `The league bans it in ${phase}:`,
    team_banned_series: 'This team banned it earlier in the series',
  }
  return text[w.code]
}

/** Each reason code in words, with its count. */
export const WhyText = ({ w }: { w: Why }) => (
  <>
    {reason(w)} {w.rate && <ShareText share={w.rate} unit="games" percent />}
  </>
)

/** Every reason for a suggested champion, for its tooltip. */
export const whyTip = (o: Pick<Option, 'champion' | 'why'>) =>
  tip(o.champion, ...o.why.map((w) => `${reason(w)}${w.rate ? ` ${gamesLine(w.rate)}` : ''}`))
