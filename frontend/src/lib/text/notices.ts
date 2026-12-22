import type { HealthOut, PlayerPlacesOut } from '@/api/generated'

export const GRID_LINE = 'Official Riot Esports Data powered by GRID'
export const gridNotice = (app: string) =>
  `${app} and any product on it are not endorsed or sponsored by Riot Games or GRID.`
export const riotNotice = (app: string) =>
  `${app} isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.`
export const TEAM_MARKS =
  'Team names are trademarks of their owners, shown only to identify the teams.'
export const LICENCE =
  'Match data by GRID (© GRID eSports GmbH, Riot Games; © 2026 Cloud9 Esports), for this hackathon only, results and statistics only.'
export const REPO = 'https://github.com/average-67/lol-macro-scouting-draft-management-system'
export const CREDIT = 'League of Legends and its images (Data Dragon) belong to Riot Games.'
export const AUTHORS = 'By average-67, not affiliated with Cloud9, JetBrains or GRID.'
export const placesCredit = (places: PlayerPlacesOut) =>
  `Player countries: ${places.source}, as of ${places.fetched}.`

export const dataCut = (cut: HealthOut) =>
  cut.status === 'ok'
    ? `Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.played.toLocaleString('en-US')} games, ${cut.teams.toLocaleString('en-US')} teams.`
    : 'No data loaded.'
