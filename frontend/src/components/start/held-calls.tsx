import type { Flag } from '@/api/generated'
import { useFlags } from '@/api/generated'
import { useAccuracyTable } from '@/hooks/use-accuracy'
import { ok } from '@/lib/query/api'
import { flagLabel, flagMeasure, heldFlags } from '@/lib/text/flags'
import { measureText } from '@/lib/stats/count'
import { Holds } from '../shared/holds'
import { Share } from '../shared/share'
import { Block } from '../shared/layout'
import { greyClass } from '@/lib/stats/count'

function FlagValue({ f }: { f: Flag }) {
  const m = flagMeasure(f)
  const games = { count: f.count, total: f.total }
  if (!m) return f.league ? <CountLine f={f} /> : null
  return (
    <span className={greyClass(games)}>
      {measureText(m.value, m.unit, games, m.digits)}
      {m.league !== undefined && m.league !== '0' && `, league ${m.league}`}
    </span>
  )
}

function CountLine({ f }: { f: Flag }) {
  return (
    <>
      <Share share={{ count: f.count, total: f.total }} unit="games" percent />
      {f.league && (
        <span className="text-label text-muted-foreground">
          {' '}
          league <Share share={f.league} unit="games" percent />
        </span>
      )}
    </>
  )
}

/** One call: its name and test once, then each player it is about. The test itself is on /accuracy. */
function Call({ flags }: { flags: Flag[] }) {
  const [first] = flags
  return (
    <li className="break-inside-avoid border-b border-border py-2">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-medium">{flagLabel({ kind: first.kind, subject: null })}</span>
        {!first.subject && <FlagValue f={first} />}
        <Holds kind={first.kind} className="ml-auto" />
      </div>
      {first.subject && (
        <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          {flags.map((f) => (
            <li key={f.subject}>
              {f.subject} <FlagValue f={f} />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** Only the calls whose test held up on unseen games; the rest stay on /accuracy. */
export function HeldCalls({ team, window }: { team: string; window: string }) {
  const flags = useFlags(team, { window })
  const table = useAccuracyTable().data
  const held = heldFlags(ok(flags.data)?.flags, table?.rows)
  if (held.length === 0) return null
  const kinds = [...new Set(held.map((f) => f.kind))]
  return (
    <Block title="Calls that held up" sub="Each was tested on games it had not seen">
      <ul className="gap-x-10 lg:columns-2">
        {kinds.map((kind) => (
          <Call key={kind} flags={held.filter((f) => f.kind === kind)} />
        ))}
      </ul>
    </Block>
  )
}
