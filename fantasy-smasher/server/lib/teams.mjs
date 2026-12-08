// Team abbreviations differ from site to site (WAS/WSH, JAC/JAX, GS/GSW ...).
// canonTeam() maps them onto one spelling so players can be matched and displayed consistently.

const COMMON = { FA: 'FA', FREE: 'FA', '': 'FA', '-': 'FA', '—': 'FA', '--': 'FA' };

const ALIASES = {
  nfl: {
    WAS: 'WSH', JAC: 'JAX', LA: 'LAR', ARZ: 'ARI', NOR: 'NO', NOS: 'NO', SFO: 'SF', GBP: 'GB',
    KCC: 'KC', TBB: 'TB', NEP: 'NE', LVR: 'LV', OAK: 'LV', SDG: 'LAC', SD: 'LAC', STL: 'LAR',
    HST: 'HOU', CLV: 'CLE', BLT: 'BAL',
  },
  nba: {
    GS: 'GSW', NY: 'NYK', NO: 'NOP', NOH: 'NOP', SA: 'SAS', PHO: 'PHX', UTAH: 'UTA', BRK: 'BKN',
    BK: 'BKN', WSH: 'WAS', CHO: 'CHA', NJN: 'BKN', NOR: 'NOP', UTH: 'UTA',
  },
  mlb: {
    CWS: 'CHW', CHA: 'CHW', CHN: 'CHC', KCR: 'KC', SDP: 'SD', SFG: 'SF', TBR: 'TB', WSN: 'WSH',
    WAS: 'WSH', ARI: 'ARI', AZ: 'ARI', OAK: 'ATH', LA: 'LAD', NYA: 'NYY', NYN: 'NYM', SLN: 'STL',
    ANA: 'LAA', FLA: 'MIA',
  },
  nhl: {
    NJD: 'NJ', TBL: 'TB', SJS: 'SJ', LAK: 'LA', WAS: 'WSH', VEG: 'VGK', MON: 'MTL', NAS: 'NSH',
    PHX: 'ARI', UTAH: 'UTA', CLS: 'CBJ', ANH: 'ANA',
  },
};

export function canonTeam(sport, raw) {
  const t = String(raw ?? '').trim().toUpperCase();
  if (t in COMMON) return COMMON[t];
  return ALIASES[sport]?.[t] ?? t;
}

// ESPN identifies pro teams by number. These tables are checked against live data by
// scripts/live-check.mjs (it flags any player whose ESPN team disagrees with the other sites).
export const ESPN_TEAMS = {
  nfl: {
    1: 'ATL', 2: 'BUF', 3: 'CHI', 4: 'CIN', 5: 'CLE', 6: 'DAL', 7: 'DEN', 8: 'DET', 9: 'GB',
    10: 'TEN', 11: 'IND', 12: 'KC', 13: 'LV', 14: 'LAR', 15: 'MIA', 16: 'MIN', 17: 'NE',
    18: 'NO', 19: 'NYG', 20: 'NYJ', 21: 'PHI', 22: 'ARI', 23: 'PIT', 24: 'LAC', 25: 'SF',
    26: 'SEA', 27: 'TB', 28: 'WSH', 29: 'CAR', 30: 'JAX', 33: 'BAL', 34: 'HOU',
  },
  nba: {
    1: 'ATL', 2: 'BOS', 3: 'NOP', 4: 'CHI', 5: 'CLE', 6: 'DAL', 7: 'DEN', 8: 'DET', 9: 'GSW',
    10: 'HOU', 11: 'IND', 12: 'LAC', 13: 'LAL', 14: 'MIA', 15: 'MIL', 16: 'MIN', 17: 'BKN',
    18: 'NYK', 19: 'ORL', 20: 'PHI', 21: 'PHX', 22: 'POR', 23: 'SAC', 24: 'SAS', 25: 'OKC',
    26: 'UTA', 27: 'WAS', 28: 'TOR', 29: 'MEM', 30: 'CHA',
  },
  mlb: {
    1: 'BAL', 2: 'BOS', 3: 'LAA', 4: 'CHW', 5: 'CLE', 6: 'DET', 7: 'KC', 8: 'MIL', 9: 'MIN',
    10: 'NYY', 11: 'ATH', 12: 'SEA', 13: 'TEX', 14: 'TOR', 15: 'ATL', 16: 'CHC', 17: 'CIN',
    18: 'HOU', 19: 'LAD', 20: 'WSH', 21: 'NYM', 22: 'PHI', 23: 'PIT', 24: 'STL', 25: 'SD',
    26: 'SF', 27: 'COL', 28: 'MIA', 29: 'ARI', 30: 'TB',
  },
  nhl: {
    1: 'BOS', 2: 'BUF', 3: 'CGY', 4: 'CHI', 5: 'DET', 6: 'EDM', 7: 'CAR', 8: 'LA', 9: 'DAL',
    10: 'MTL', 11: 'NJ', 12: 'NYI', 13: 'NYR', 14: 'OTT', 15: 'PHI', 16: 'PIT', 17: 'COL',
    18: 'SJ', 19: 'STL', 20: 'TB', 21: 'TOR', 22: 'VAN', 23: 'WSH', 24: 'WPG', 25: 'ANA',
    26: 'FLA', 27: 'NSH', 28: 'WPG', 29: 'CBJ', 30: 'MIN', 37: 'VGK', 124292: 'SEA', 129764: 'UTA',
  },
};

// Team defenses are listed by city and nickname on some sites and by abbreviation on others,
// so for D/ST entries the team abbreviation is the identity.
export const NFL_TEAM_NAMES = {
  ARI: ['arizona cardinals', 'cardinals'], ATL: ['atlanta falcons', 'falcons'],
  BAL: ['baltimore ravens', 'ravens'], BUF: ['buffalo bills', 'bills'],
  CAR: ['carolina panthers', 'panthers'], CHI: ['chicago bears', 'bears'],
  CIN: ['cincinnati bengals', 'bengals'], CLE: ['cleveland browns', 'browns'],
  DAL: ['dallas cowboys', 'cowboys'], DEN: ['denver broncos', 'broncos'],
  DET: ['detroit lions', 'lions'], GB: ['green bay packers', 'packers'],
  HOU: ['houston texans', 'texans'], IND: ['indianapolis colts', 'colts'],
  JAX: ['jacksonville jaguars', 'jaguars'], KC: ['kansas city chiefs', 'chiefs'],
  LV: ['las vegas raiders', 'raiders'], LAC: ['los angeles chargers', 'chargers'],
  LAR: ['los angeles rams', 'rams'], MIA: ['miami dolphins', 'dolphins'],
  MIN: ['minnesota vikings', 'vikings'], NE: ['new england patriots', 'patriots'],
  NO: ['new orleans saints', 'saints'], NYG: ['new york giants', 'giants'],
  NYJ: ['new york jets', 'jets'], PHI: ['philadelphia eagles', 'eagles'],
  PIT: ['pittsburgh steelers', 'steelers'], SF: ['san francisco 49ers', '49ers'],
  SEA: ['seattle seahawks', 'seahawks'], TB: ['tampa bay buccaneers', 'buccaneers'],
  TEN: ['tennessee titans', 'titans'], WSH: ['washington commanders', 'commanders'],
};

const NAME_TO_TEAM = new Map();
for (const [abbr, names] of Object.entries(NFL_TEAM_NAMES)) for (const n of names) NAME_TO_TEAM.set(n, abbr);

/** "Detroit Lions", "Lions D/ST", "Lions, Detroit" -> "DET" (or undefined). */
export function nflTeamFromDefenseName(raw) {
  let s = String(raw ?? '').toLowerCase().replace(/d\/st|dst|defense|def\b/g, '').replace(/[.,]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  if (NAME_TO_TEAM.has(s)) return NAME_TO_TEAM.get(s);
  // "Lions, Detroit" flips to "detroit lions" once split on the comma
  const flipped = String(raw ?? '').toLowerCase().split(',').map((x) => x.replace(/d\/st|dst|defense/g, '').trim()).reverse().join(' ').trim();
  if (NAME_TO_TEAM.has(flipped)) return NAME_TO_TEAM.get(flipped);
  for (const [name, abbr] of NAME_TO_TEAM) if (s.endsWith(name) || s.startsWith(name)) return abbr;
  return undefined;
}
