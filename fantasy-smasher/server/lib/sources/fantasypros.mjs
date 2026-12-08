import { get } from '../http.mjs';
import { canonTeam } from '../teams.mjs';
import { canonPositions } from '../positions.mjs';

// ---- Expert consensus ranking (ECR) ---------------------------------------------------------

const ECR_URL = {
  nfl: { standard: 'nfl/rankings/consensus-cheatsheets.php', half: 'nfl/rankings/half-point-ppr-cheatsheets.php', ppr: 'nfl/rankings/ppr-cheatsheets.php' },
  nba: 'nba/rankings/overall.php',
  mlb: 'mlb/rankings/overall.php',
  nhl: 'nhl/rankings/overall.php',
};

export const ecr = {
  id: 'fantasypros-ecr',
  sports: ['nfl', 'nba', 'mlb', 'nhl'],
  outputs: () => [{ id: 'fantasypros', name: 'FantasyPros', weight: 1 }],
  async run({ sport, scoring, season }) {
    const path = sport === 'nfl' ? ECR_URL.nfl[scoring] : ECR_URL[sport];
    const html = await get(`https://www.fantasypros.com/${path}`, { timeoutMs: 25000 });
    const { entries, updated, experts } = parseEcr(html, sport, season);
    return [{
      id: 'fantasypros', name: 'FantasyPros', weight: 1, scoringAware: sport === 'nfl',
      entries, updated, note: `Consensus of ${experts} experts`,
    }];
  },
};

export function parseEcr(html, sport, season) {
  const m = html.match(/var ecrData = (\{[\s\S]*?\});\s*\n/);
  if (!m) throw new Error('FantasyPros changed its page layout (no ranking data found)');
  const data = JSON.parse(m[1]);
  if (String(data.year) !== String(season.startYear)) {
    throw new Error(`FantasyPros is still showing ${data.year} rankings`);
  }
  const entries = (data.players ?? [])
    .map((p) => ({
      name: p.player_name,
      team: canonTeam(sport, p.player_team_id),
      positions: canonPositions(sport, p.player_positions || p.player_position_id),
      rank: Number(p.rank_ecr),
    }))
    .filter((e) => e.name && Number.isFinite(e.rank) && e.rank > 0);
  return { entries, updated: data.last_updated ? `updated ${data.last_updated}` : null, experts: data.total_experts ?? '?' };
}

// ---- Average draft position by site (NBA, MLB, NHL) -----------------------------------------
// FantasyPros publishes one table with a column per host site. We turn each column into a source.

const ADP_COLUMNS = {
  Yahoo: { id: 'yahoo', name: 'Yahoo', weight: 1 },
  CBS: { id: 'cbs', name: 'CBS Sports', weight: 1 },
  ESPN: { id: 'espn-adp', name: 'ESPN drafts', weight: 0.5 }, // same site as the ESPN list above, so counted half
  RTS: { id: 'rts', name: 'RTSports', weight: 1 },
  NFBC: { id: 'nfbc', name: 'NFBC', weight: 1 },
  FT: { id: 'fantrax', name: 'Fantrax', weight: 1 },
};

export const ADP_OUTPUTS = {
  nba: ['Yahoo', 'ESPN'],
  nhl: ['Yahoo', 'ESPN'],
  mlb: ['Yahoo', 'CBS', 'RTS', 'NFBC', 'FT', 'ESPN'],
};

export const adp = {
  id: 'fantasypros-adp',
  sports: ['nba', 'mlb', 'nhl'],
  outputs: (sport) => ADP_OUTPUTS[sport].map((c) => ADP_COLUMNS[c]),
  async run({ sport, season }) {
    const html = await get(`https://www.fantasypros.com/${sport}/adp/overall.php`, { timeoutMs: 25000 });
    return parseAdp(html, sport, season);
  },
};

export function parseAdp(html, sport, season) {
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) ?? [])[1] ?? '';
  const yearOk = sport === 'nba' || sport === 'nhl' ? title.includes(season.label) : title.includes(String(season.year));
  if (!yearOk) throw new Error(`FantasyPros ADP isn't showing ${season.label} yet`);

  const start = html.indexOf('id="data"');
  const end = html.indexOf('</table>', start);
  if (start < 0 || end < 0) throw new Error('FantasyPros changed its ADP page layout');
  const table = html.slice(start, end);

  const headers = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => strip(m[1]));
  const bodyStart = table.indexOf('<tbody');
  // The site leaves <tr> tags unclosed, so split on the opening tag instead.
  const rows = table.slice(bodyStart).split(/<tr[^>]*>/).slice(1);

  const wanted = ADP_OUTPUTS[sport].filter((c) => headers.includes(c));
  const buckets = Object.fromEntries(wanted.map((c) => [c, []]));

  for (const row of rows) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (cells.length < headers.length - 1) continue;
    const nameMatch =
      cells[1]?.match(/fp-player-name="([^"]+)"/) ?? cells[1]?.match(/class="player-name[^"]*"[^>]*>([^<]+)</);
    if (!nameMatch) continue;
    // NBA: "(DEN - C)"; MLB: "(LAD - SP,DH)"; NHL: "COL" with a separate POS column.
    const meta = strip((cells[1].match(/<small>([\s\S]*?)<\/small>/) ?? [])[1] ?? '').replace(/^\(|\)$/g, '');
    const posCol = headers.indexOf('POS');
    let teamRaw = meta;
    let positions = '';
    if (posCol >= 0) {
      positions = strip(cells[posCol] ?? '');
    } else if (meta.includes(' - ')) {
      [teamRaw, positions] = meta.split(' - ').map((x) => x.trim());
    } else {
      // Players without a team are listed with positions only.
      teamRaw = 'FA';
      positions = meta;
    }
    const base = {
      name: decode(nameMatch[1]),
      team: canonTeam(sport, teamRaw),
      positions: canonPositions(sport, positions),
    };
    for (const col of wanted) {
      const idx = headers.indexOf(col);
      const value = Number(strip(cells[idx] ?? ''));
      if (Number.isFinite(value) && value > 0) buckets[col].push({ ...base, adp: value });
    }
  }

  return wanted.map((col) => {
    const spec = ADP_COLUMNS[col];
    const sorted = buckets[col].sort((a, b) => a.adp - b.adp);
    return {
      ...spec,
      scoringAware: false,
      entries: sorted.map((e, i) => ({ name: e.name, team: e.team, positions: e.positions, rank: i + 1, adp: e.adp })),
      updated: null,
      note: `${spec.name} average draft position, via FantasyPros`,
    };
  }).filter((s) => s.entries.length > 0);
}

const strip = (s) => decode(String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
const decode = (s) => String(s).replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
