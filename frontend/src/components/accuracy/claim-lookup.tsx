import { useState } from 'react'
import { history, type HistoryOut } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { gameItems } from '@/lib/text/game-items'

const field = 'rounded-md border border-input bg-background px-2 py-1 text-foreground'

/** Check a claim (J31): the games where a team's player played a champion, from /history, as a record and never a forecast. */
export function ClaimLookup() {
  const { list, name } = useTeamList()
  const [team, setTeam] = useState('')
  const [player, setPlayer] = useState('')
  const [champion, setChampion] = useState('')
  const [out, setOut] = useState<HistoryOut | 'error' | null>(null)
  const slug = list.find((t) => t.name.toLowerCase() === team.trim().toLowerCase())?.slug
  const ready = !!slug && !!player.trim() && !!champion.trim()
  const run = async () => {
    setOut(null)
    try {
      const r = await history(slug!, {
        window: 'all',
        player: player.trim(),
        champion: champion.trim(),
      })
      setOut(r.status === 200 ? r.data : 'error')
    } catch {
      setOut('error')
    }
  }
  return (
    <Block
      className="mt-4"
      title="Check a claim"
      sub="Has a player ever played a champion? The games it finds, as history."
    >
      <form
        className="flex flex-wrap items-center gap-2 text-label"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) void run()
        }}
      >
        <input
          list="claim-teams"
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          placeholder="Team"
          aria-label="Team"
          className={field}
        />
        <datalist id="claim-teams">
          {list.map((t) => (
            <option key={t.slug} value={t.name} />
          ))}
        </datalist>
        <input
          value={player}
          onChange={(e) => setPlayer(e.target.value)}
          placeholder="Player"
          aria-label="Player"
          className={field}
        />
        <input
          value={champion}
          onChange={(e) => setChampion(e.target.value)}
          placeholder="Champion"
          aria-label="Champion"
          className={field}
        />
        <button
          type="submit"
          disabled={!ready}
          className="rounded-md border border-input px-3 py-1 disabled:opacity-50"
        >
          Check
        </button>
      </form>
      {out === 'error' && <p className="mt-2 text-muted-foreground">Could not check that claim.</p>}
      {out && out !== 'error' && (
        <div className="mt-3">
          <p>
            {out.record.total === 0 ? (
              <span className="text-muted-foreground">No games found for that claim.</span>
            ) : (
              <>
                Played in{' '}
                <Share share={{ count: out.record.total, total: out.games }} unit="games" percent />{' '}
                (won <Share share={out.record} unit="games" percent />)
              </>
            )}
          </p>
          <ul className="mt-1 text-label text-muted-foreground">
            {gameItems(out, name).map((g) => (
              <li key={g.id}>{g.label}</li>
            ))}
          </ul>
        </div>
      )}
    </Block>
  )
}
