// What the app can ask for: sports, their positions and the scoring styles on offer.
// Keep app/src/config.ts in step with this file.

export const SPORTS = {
  nfl: {
    id: 'nfl',
    positions: ['QB', 'RB', 'WR', 'TE', 'K', 'DST'],
    scorings: ['standard', 'half', 'ppr'],
    depth: 250,
  },
  nba: {
    id: 'nba',
    positions: ['PG', 'SG', 'SF', 'PF', 'C'],
    scorings: ['categories', 'points'],
    depth: 200,
  },
  mlb: {
    id: 'mlb',
    positions: ['C', '1B', '2B', '3B', 'SS', 'OF', 'DH', 'SP', 'RP'],
    scorings: ['categories', 'points'],
    depth: 300,
  },
  nhl: {
    id: 'nhl',
    positions: ['C', 'LW', 'RW', 'D', 'G'],
    scorings: ['categories', 'points'],
    depth: 200,
  },
};

export function validate(sport, scoring) {
  const s = SPORTS[sport];
  if (!s) return `Unknown sport "${sport}". Try one of: ${Object.keys(SPORTS).join(', ')}.`;
  if (!s.scorings.includes(scoring)) {
    return `"${scoring}" scoring isn't offered for ${sport}. Try one of: ${s.scorings.join(', ')}.`;
  }
  return null;
}

/**
 * The season a ranking list has to belong to to count as "current".
 * NFL and MLB seasons are named for the year they start in.
 * NBA and NHL seasons run across New Year; ESPN names them for the year they end in,
 * and rankings for the next one appear around August.
 */
export function currentSeason(sport, now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  if (sport === 'nba' || sport === 'nhl') {
    const end = m >= 8 ? y + 1 : y;
    return { year: end, startYear: end - 1, label: `${end - 1}-${String(end).slice(2)}` };
  }
  if (sport === 'nfl') {
    // Rankings for the next NFL season start appearing after the Super Bowl.
    const start = m >= 3 ? y : y - 1;
    return { year: start, startYear: start, label: String(start) };
  }
  return { year: y, startYear: y, label: String(y) };
}
