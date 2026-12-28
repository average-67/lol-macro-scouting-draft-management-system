const TEAM = '/teams/cloud9'

/** What differs between the two apps; the specs next to this file are shared. */
export const APP = {
  name: 'Lookout',
  team: 'cloud9',
  opponent: 'team-liquid',
  teamPath: TEAM,
  // Every page in the side navigation.
  routes: [
    TEAM,
    `${TEAM}/draft`,
    `${TEAM}/players`,
    `${TEAM}/champions`,
    `${TEAM}/items`,
    `${TEAM}/objectives`,
    `${TEAM}/jungle`,
    `${TEAM}/economy`,
    `${TEAM}/maps`,
    `${TEAM}/matchup`,
    `${TEAM}/report`,
    `${TEAM}/forecast`,
    '/accuracy',
    '/about',
  ],
  // Old addresses and where they lead.
  redirects: [
    ['/summary', TEAM, '/teams'],
    ['/brief', `${TEAM}/report`, '/teams?from=/report'],
    ['/reference', '/accuracy', '/accuracy'],
  ],
  // Percentages with no x/n beside them, and why.
  percentAllowlist: ['0%', '25%', '50%', '75%', '100%'], // chart axis ticks
  // Endpoints no page calls on purpose, with the reason.
  unusedEndpoints: {
    'GET /api/teams/{team}/protect': 'No LoL page reads it yet; this port adds no page for it.',
    'GET /api/teams/{team}/replay': 'No LoL page reads it yet; this port adds no page for it.',
  } as Record<string, string>,
  // Any report page, for the checks that need one.
  anyPage: `${TEAM}/players`,
  sureCardTeam: 'g2-esports',
  mapPage: '/maps',
  report: {
    path: '/report',
    board: {
      button: 'Draft plan',
      rows: ['Our bans', 'Our picks'],
      names: ['Ahri', 'Azir'],
      type: 'az',
    },
  },
}
