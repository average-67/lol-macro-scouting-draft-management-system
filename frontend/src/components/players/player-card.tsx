import { PastLine } from './past-line'
import { type Player, type PoolChampion, type Share, useHistory } from '@/api/generated'
import { TrendLine } from '@/components/shared/charts/trend'
import { Dashes, LineBar } from '@/components/shared/charts/bars'
import { ChampionIcon, TileArt, useSplash } from '@/components/shared/pictures/champion-icon'
import { GoPicture } from '@/components/shared/layout/go'
import { Accent, Hero, type HeroStat, PictureTile } from '@/components/shared/cards/hero'
import { Hint } from '@/components/shared/tips/hint'
import { LaneLeaders } from '@/components/shared/cards/lane-leaders'
import { Block } from '@/components/shared/layout/block'
import { ChampionName } from '@/components/shared/layout/names'
import { SortHead, useSort } from '@/components/shared/layout/sort-head'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useLinks } from '@/hooks/address/use-links'
import { isSmall, live, numberOf, pct, percentText, shareText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { playerTrend } from '@/lib/stats/player-trend'
import { joinSmall, trendCard } from '@/lib/stats/trend'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { capitalise } from '@/lib/text/format'
import { knownFor } from './known-for'
import { PlayerName } from './player-name'
import { TraitList } from './trait-list'

const ROWS = 6
const MOST = 3
const MIDDLE = 0.5
const NOTHING: Share = { count: 0, total: 0 }
const COLUMNS: {
  label: string
  of: (c: PoolChampion) => Share | null | undefined
  look: string
}[] = [
  { label: 'Picked', of: (c) => c.games, look: 'bg-bar' },
  { label: 'Won', of: (c) => c.won, look: 'bg-positive' },
  { label: 'Picked when open', of: (c) => c.open_picked, look: 'bg-bar' },
]

type PoolProps = { player: string; list: PoolChampion[]; elsewhere?: boolean }

function Pool({ player, list, elsewhere }: PoolProps) {
  const most = list.slice(0, ROWS)
  const { sort, rows } = useSort(
    'champion pool',
    most,
    (c, column) => {
      const share = COLUMNS.find((x) => x.label === column)?.of(c)
      return live(share) ? pct(share) : undefined
    },
    COLUMNS[0].label,
  )
  const columns = COLUMNS.filter(({ of }) => rows.some((c) => live(of(c)))).map((x) => ({
    ...x,
    most: Math.max(1, ...rows.map((c) => pct(x.of(c) ?? NOTHING))),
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
            <SortHead key={x.label} sort={sort} column={x.label}>
              {x.label}
            </SortHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow key={c.champion}>
            <TableCell>
              <span className="flex items-center gap-2 font-medium">
                <ChampionIcon name={c.champion} size={32} />
                <ChampionName name={c.champion} />
              </span>
            </TableCell>
            {columns.map(({ label, of, most, look }) => {
              const share = of(c)
              return (
                <TableCell key={label}>
                  {live(share) ? (
                    <span
                      {...tipOn(shareCard(label, share))}
                      className={cn(
                        'inline-block w-24 text-left',
                        isSmall(share) && 'text-muted-foreground',
                      )}
                    >
                      {percentText(share)}
                      <Dashes
                        part={pct(share) / most}
                        look={cn(look, isSmall(share) && 'opacity-few')}
                      />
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

export function PlayerHero({ p, main }: PlayerProps & { main?: PoolChampion }) {
  const links = useLinks()
  const known = knownFor(p)
  const team = useRouteTeam() ?? ''
  const { window = ALL_GAMES, side, game } = usePageSearch()
  const history = ok(useHistory(team, { window, side, game_number: game }).data)
  const { picked, won } = playerTrend(history?.matches ?? [], p.name, main?.champion ?? '')
  const open = joinSmall(
    (main?.open_by_event ?? []).map((e) => ({ name: e.event, share: e.share })),
    () => ({}),
  )
  const ahead = known.find((k) => k.ahead)
  const stats: HeroStat[] = main
    ? [
        {
          label: 'Picked',
          ...numberOf(main.games),
          trend: <TrendLine values={picked.map((e) => pct(e.share))} />,
          ...(picked.length > 0 && { tip: trendCard('Picked', main.games, 'games', picked) }),
        },
        {
          label: 'Won',
          ...numberOf(main.won),
          trend: <TrendLine values={won.map((e) => pct(e.share))} />,
          ...(won.length > 0 && { tip: trendCard('Won', main.won, 'games', won) }),
        },
        ...(live(main.open_picked)
          ? [
              {
                label: 'Picked when open',
                ...numberOf(main.open_picked),
                trend: <TrendLine values={open.map((e) => pct(e.share))} />,
                tip: {
                  ...(open.length > 0
                    ? trendCard('Picked when open', main.open_picked, 'games', open)
                    : { title: 'Picked when open' }),
                  foot: ['Open: neither team had banned or picked it.'],
                },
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
      note={
        main && (
          <span className="mt-1 inline-flex items-center gap-2 align-middle">
            Signature champions
            {p.champions
              .filter((c) => c.games.count > 0)
              .slice(0, MOST)
              .map((c) => (
                <span
                  key={c.champion}
                  className="flex"
                  {...tipOn(
                    shareCard(c.champion, c.games, {
                      sub: 'Picked',
                      rows: [shareRow('Won', c.won)],
                    }),
                  )}
                >
                  <GoPicture
                    go={links.champion(c.champion)}
                    label={c.champion}
                    className="lift rounded-sm shadow-none! ring-1 ring-brand/70 hover:shadow-(--shadow-2)!"
                  >
                    <ChampionIcon name={c.champion} size={32} />
                  </GoPicture>
                </span>
              ))}
          </span>
        )
      }
      ground={useSplash(main?.champion)}
      stats={stats}
    >
      {ahead?.ahead && (
        <div className="mb-3 grid w-full max-w-80 gap-1.5 text-label font-medium">
          <Hint tip={ahead.why}>{ahead.label}</Hint>
          <LineBar part={pct(ahead.ahead) / 100} line={MIDDLE} />
          <span className="flex items-baseline justify-between gap-3 text-caption text-muted-foreground">
            Ahead of {ahead.ahead.count} of {ahead.ahead.total} in the role
            <span className="text-label whitespace-nowrap text-positive">{ahead.value}</span>
          </span>
        </div>
      )}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {known
          .filter((k) => k !== ahead)
          .map((k) => (
            <li key={k.label} className="self-center text-label font-medium">
              <Hint tip={k.why}>{k.label}</Hint>
            </li>
          ))}
        {main && (
          <li>
            <LaneLeaders champion={main.champion} role={p.role} label="Lane counters" />
          </li>
        )}
      </ul>
    </Hero>
  )
}

type AlsoPlaysProps = { c: PoolChampion; tag?: string }

export function AlsoPlays({ c, tag }: AlsoPlaysProps) {
  const links = useLinks()
  const won = numberOf(c.won, 'games won')
  return (
    <PictureTile
      name="Also plays"
      tag={tag}
      call={{
        page: links.champion(c.champion),
        title: c.champion,
        ...won,
        word: 'won',
        league: (
          <>
            Picked <Accent>{shareText(c.games)}</Accent>
            {live(c.open_picked) && (
              <>
                , <Accent>{shareText(c.open_picked)}</Accent> when open
              </>
            )}
          </>
        ),
        art: <TileArt name={c.champion} />,
      }}
    />
  )
}

export const PoolBlock = ({ p, list }: PlayerProps & { list: PoolChampion[] }) => (
  <Block
    mark="crown"
    title={`Other champions of ${p.name}`}
    lead="The most played first."
    sub="Picked when open: games they took it when neither team had banned or picked it."
  >
    <Pool player={p.name} list={list} />
  </Block>
)

export const BeforeBlock = ({ p }: PlayerProps) => (
  <Block
    mark="crown"
    title="Champions on past teams"
    lead={`${p.name}'s champions with other teams.`}
    sub="History only: it does not count for the forecasts."
  >
    <PastLine p={p} unit="games" />
    <Pool player={p.name} list={p.before ?? []} elsewhere />
  </Block>
)

export const TraitsBlock = ({ p }: PlayerProps) => (
  <Block
    mark="level"
    title={`${p.name} in the role`}
    lead="Right of the line: ahead of the lane opponent, or above the league."
    sub="For a lead the line is even. For the rest it is the average of the role in their league, shown by the cup. #1 is the highest of the role. A longer bar is a larger gap, compared within one row of leads or among the numbers for the whole game."
  >
    <TraitList traits={p.traits ?? []} />
  </Block>
)
