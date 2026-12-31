import type { Stay } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { Row, Rows } from '@/components/shared/layout/row'
import { Share } from '@/components/shared/charts/share'
import { isSmall } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { shortDate } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const LEAST = 1.5

type RosterProps = { stays: Stay[] }

export function Roster({ stays }: RosterProps) {
  const from = Math.min(...stays.map((s) => Date.parse(s.first)))
  const to = Math.max(...stays.map((s) => Date.parse(s.last)))
  const at = (day: string) => (100 * (Date.parse(day) - from)) / Math.max(1, to - from)
  return (
    <Block
      mark="crown"
      title="Who played, and when?"
      lead="From the first to the last game in this window."
      sub="A gap inside a bar is not shown: the count says how many of the team's games the player was in."
    >
      <Rows label="Players over time" whole>
        {stays.map((s, i) => (
          <Row
            key={`${s.name}${s.role}`}
            split={i > 0 && s.role !== stays[i - 1].role}
            label={
              <>
                {s.name} <span className="text-muted-foreground capitalize">{s.role}</span>
              </>
            }
            value={<Share share={s.games} unit="games" compact percent />}
            tip={shareCard(s.name, s.games, {
              sub: `${shortDate(s.first)} to ${shortDate(s.last)}`,
            })}
          >
            <span aria-hidden className="relative block h-bar rounded-full bg-track">
              <span
                className={cn(
                  'bar-fill absolute inset-y-0 rounded-full bg-bar',
                  isSmall(s.games) && 'opacity-few',
                )}
                style={{
                  left: `${Math.min(100 - LEAST, at(s.first))}%`,
                  width: `${Math.max(LEAST, at(s.last) - at(s.first))}%`,
                }}
              />
            </span>
          </Row>
        ))}
      </Rows>
    </Block>
  )
}
