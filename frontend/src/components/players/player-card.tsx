import type { Player, PoolChampion, Share } from '@/api/generated'
import { Dashes } from '@/components/shared/bars'
import { TileArt, useSplash } from '@/components/shared/champion-icon'
import { Hero, type HeroStat, PictureTile } from '@/components/shared/hero'
import { Tip } from '@/components/shared/hint'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block } from '@/components/shared/layout'
import { PickIcon } from '@/components/shared/pick-icon'
import { Share as ShareText } from '@/components/shared/share'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { usePick } from '@/hooks/use-pick'
import { useLinks } from '@/hooks/use-links'
import { live, numberOf, rankOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { knownFor } from './known-for'
import { PlayerName } from './player-name'
import { TraitList } from './trait-list'

const ROWS = 6
const NOTHING: Share = { count: 0, total: 0 }
const COLUMNS: {
  label: string
  /** the colour of its dashes: one for each kind of number */
  fill: string
  of: (c: PoolChampion) => Share | null | undefined
}[] = [
  { label: 'Games on it', fill: 'bg-gold-tone', of: (c) => c.games },
  { label: 'Games won', fill: 'bg-green-tone', of: (c) => c.won },
  { label: 'Picked when open', fill: 'bg-violet-tone', of: (c) => c.open_picked },
]

type PoolProps = { player: string; list: PoolChampion[]; elsewhere?: boolean }

function Pool({ player, list, elsewhere }: PoolProps) {
  const { pick } = usePick()
  const rows = list.slice(0, ROWS)
  const columns = COLUMNS.filter(({ of }) => rows.some((c) => live(of(c)))).map((x) => ({
    ...x,
    most: Math.max(1, ...rows.map((c) => rankOf(x.of(c) ?? NOTHING))),
  }))
  return (
    <Table
      label={`${player} champions${elsewhere ? ' for other teams' : ''}`}
      className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5"
    >
      <TableHeader>
        <TableRow>
          <TableHead>Champion</TableHead>
          {columns.map((x) => (
            <TableHead key={x.label}>{x.label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow
            key={c.champion}
            data-tip={tip(
              `${player} on ${c.champion}`,
              `Played in ${gamesLine(c.games)}`,
              `Won ${gamesLine(c.won)}`,
              live(c.open_picked) && `Picked when open: ${gamesLine(c.open_picked)}`,
            )}
            className={cn('row-live', pick === c.champion && 'bg-accent-tint')}
          >
            <TableCell>
              <span className="flex items-center gap-2 font-medium">
                <PickIcon kind="champion" name={c.champion} size={32} />
                {c.champion}
              </span>
            </TableCell>
            {columns.map(({ label, fill, of, most }) => {
              const share = of(c)
              return (
                <TableCell key={label}>
                  {live(share) ? (
                    <span className="inline-block w-24 text-left">
                      <ShareText share={share} unit="games" percent compact />
                      <Dashes part={Math.max(0, rankOf(share)) / most} fill={fill} />
                    </span>
                  ) : (
                    '—'
                  )}
                </TableCell>
              )
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

type PlayerProps = { p: Player }

/** The player picked, on the champion they play most: what they are known for, and how that champion goes. */
export function PlayerHero({ p, main }: PlayerProps & { main?: PoolChampion }) {
  const known = knownFor(p)
  const stats: HeroStat[] = main
    ? [
        { label: 'Picked', ...numberOf(main.games) },
        { label: 'Won', ...numberOf(main.won) },
        ...(live(main.open_picked)
          ? [
              {
                label: 'When open',
                ...numberOf(main.open_picked),
                tip: `How often ${p.name} took ${main.champion} when neither team had banned or picked it`,
              },
            ]
          : []),
      ]
    : []
  return (
    <Hero
      mark="crown"
      title={p.role ? capitalise(p.role) : 'Role unknown'}
      lead="On the champion they play most."
      name={<PlayerName name={p.name} />}
      note={main && `Most on ${main.champion}`}
      ground={useSplash(main?.champion)}
      stats={stats}
    >
      <ul className="flex flex-wrap gap-1.5">
        {known.map((k) => (
          <li key={k.label}>
            <Tip tip={k.why}>
              <span
                tabIndex={0}
                className="inline-block rounded-sm bg-foreground/12 px-2.5 py-1 text-label font-medium"
              >
                {k.label}
              </span>
            </Tip>
          </li>
        ))}
        {main && (
          <li>
            <LaneLeaders
              champion={main.champion}
              role={p.role}
              label={`Who beats ${main.champion} in lane?`}
            />
          </li>
        )}
      </ul>
    </Hero>
  )
}

const of = (s: Share) => `${s.count}/${s.total}`

/** Another champion of theirs; it opens the page of that champion. */
export function AlsoPlays({ c }: { c: PoolChampion }) {
  const links = useLinks()
  return (
    <PictureTile
      name="Also plays"
      call={{
        page: links.champion(c.champion),
        title: c.champion,
        ...numberOf(c.won, 'games won'),
        league: `Played ${of(c.games)}${live(c.open_picked) ? `, when open ${of(c.open_picked)}` : ''}`,
        art: <TileArt name={c.champion} />,
      }}
    />
  )
}

export const PoolBlock = ({ p, list }: PlayerProps & { list: PoolChampion[] }) => (
  <Block
    mark="crown"
    title={`What else does ${p.name} play?`}
    lead="The most played first."
    sub="Picked when open: games they took it when neither team had banned or picked it."
  >
    <Pool player={p.name} list={list} />
  </Block>
)

export const BeforeBlock = ({ p }: PlayerProps) => (
  <Block
    mark="crown"
    title="What did they play before?"
    lead={`${p.name}'s champions with other teams.`}
    sub="History only: it does not count for the forecasts."
  >
    <Pool player={p.name} list={p.before ?? []} elsewhere />
  </Block>
)

export const TraitsBlock = ({ p }: PlayerProps) => (
  <Block
    mark="level"
    title={`How does ${p.name} play?`}
    lead="Further right: higher in the role."
    sub="Beside the role in their league. The line in the middle is the middle of the role."
  >
    <TraitList traits={p.traits ?? []} />
  </Block>
)
