import { get } from '../http.mjs';
import { ESPN_TEAMS, canonTeam } from '../teams.mjs';
import { canonPositions } from '../positions.mjs';

const GAME = { nfl: 'ffl', nba: 'fba', mlb: 'flb', nhl: 'fhl' };
const LIMIT = { nfl: 400, nba: 220, mlb: 320, nhl: 250 };

// ESPN's default position ids, per sport.
const POS = {
  nfl: { 1: 'QB', 2: 'RB', 3: 'WR', 4: 'TE', 5: 'K', 16: 'DST' },
  nba: { 1: 'PG', 2: 'SG', 3: 'SF', 4: 'PF', 5: 'C' },
  mlb: { 1: 'SP', 2: 'C', 3: '1B', 4: '2B', 5: '3B', 6: 'SS', 7: 'OF', 8: 'OF', 9: 'OF', 10: 'DH', 11: 'RP' },
  nhl: { 1: 'C', 2: 'LW', 3: 'RW', 4: 'D', 5: 'G' },
};

// Which of ESPN's own rank lists matches the scoring style the user picked.
function rankTypes(sport, scoring) {
  if (sport === 'nfl') {
    if (scoring === 'ppr') return ['PPR'];
    if (scoring === 'half') return ['STANDARD', 'PPR']; // ESPN has no half-PPR list, so use the midpoint
    return ['STANDARD'];
  }
  if (sport === 'nhl') return ['STANDARD'];
  return [scoring === 'categories' ? 'ROTO' : 'STANDARD'];
}

export const provider = {
  id: 'espn',
  sports: ['nfl', 'nba', 'mlb', 'nhl'],
  outputs: () => [{ id: 'espn', name: 'ESPN', weight: 1 }],
  async run({ sport, scoring, season }) {
    const types = rankTypes(sport, scoring);
    const filter = {
      players: { limit: LIMIT[sport], sortDraftRanks: { sortPriority: 100, sortAsc: true, value: types[types.length - 1] } },
    };
    let data;
    try {
      data = await get(
        `https://lm-api-reads.fantasy.espn.com/apis/v3/games/${GAME[sport]}/seasons/${season.year}/segments/0/leaguedefaults/3?view=kona_player_info`,
        { headers: { 'x-fantasy-filter': JSON.stringify(filter) }, timeoutMs: 40000, as: 'json' },
      );
    } catch (e) {
      if (e.status === 404) throw new Error(`ESPN hasn't opened ${season.label} rankings yet`);
      throw e;
    }
    return [{ id: 'espn', name: 'ESPN', weight: 1, scoringAware: true, entries: parseEspn(data, sport, types), updated: null, note: 'ESPN draft rankings' }];
  },
};

export function parseEspn(data, sport, types) {
  const rows = [];
  for (const item of data?.players ?? []) {
    const p = item.player ?? {};
    const ranks = types.map((t) => p.draftRanksByRankType?.[t]?.rank).filter((r) => Number.isFinite(r) && r > 0);
    if (ranks.length !== types.length) continue;
    const blended = ranks.reduce((a, b) => a + b, 0) / ranks.length;
    const pos = POS[sport][p.defaultPositionId];
    const eligible = canonPositions(sport, pos ? [pos] : []);
    rows.push({
      name: p.fullName,
      team: canonTeam(sport, ESPN_TEAMS[sport][p.proTeamId] ?? 'FA'),
      positions: eligible,
      score: blended,
    });
  }
  // Order by ESPN's own rank (midpoint for blends) and number them 1..n.
  rows.sort((a, b) => a.score - b.score);
  return rows.map((r, i) => ({ name: r.name, team: r.team, positions: r.positions, rank: i + 1 }));
}
