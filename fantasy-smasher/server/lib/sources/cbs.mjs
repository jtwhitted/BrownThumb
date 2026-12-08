import { get } from '../http.mjs';
import { canonTeam, nflTeamFromDefenseName } from '../teams.mjs';
import { canonPositions } from '../positions.mjs';

const SLUG = { nfl: 'football', nba: 'basketball', nhl: 'hockey' };

export const provider = {
  id: 'cbs',
  sports: ['nfl', 'nba', 'nhl'],
  outputs: () => [{ id: 'cbs', name: 'CBS Sports', weight: 1 }],
  async run({ sport }) {
    const html = await get(`https://www.cbssports.com/fantasy/${SLUG[sport]}/draft/averages/`, { timeoutMs: 25000 });
    return [{
      id: 'cbs', name: 'CBS Sports', weight: 1, scoringAware: false,
      entries: parseCbs(html, sport), updated: null, note: 'CBS average draft position',
    }];
  },
};

export function parseCbs(html, sport) {
  const table = html.match(/<table class="TableBase-table"[\s\S]*?<\/table>/);
  if (!table) throw new Error('CBS has no draft averages posted for this sport right now');
  const rows = table[0].match(/<tr class="TableBase-bodyTr">[\s\S]*?<\/tr>/g) ?? [];
  const out = [];
  for (const row of rows) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const rank = Number(strip(cells[0] ?? ''));
    const long = (cells[1] ?? '').match(/CellPlayerName--long">([\s\S]*?)<\/span><\/span>/);
    if (!long) continue;
    const name = strip((long[1].match(/<a [^>]*>([\s\S]*?)<\/a>/) ?? [])[1] ?? '');
    const pos = strip((long[1].match(/CellPlayerName-position">([\s\S]*?)<\/span>/) ?? [])[1] ?? '');
    const team = strip((long[1].match(/CellPlayerName-team">([\s\S]*?)<\/span>/) ?? [])[1] ?? '');
    if (!name || !(rank > 0)) continue;
    const isDef = sport === 'nfl' && /^(DST|D\/ST|DEF)$/i.test(pos);
    out.push({
      name,
      team: isDef ? (nflTeamFromDefenseName(name) ?? canonTeam(sport, team)) : canonTeam(sport, team),
      positions: canonPositions(sport, pos),
      rank,
    });
  }
  if (!out.length) throw new Error('CBS changed its draft averages layout');
  out.sort((a, b) => a.rank - b.rank);
  return out.map((e, i) => ({ ...e, rank: i + 1 }));
}

const strip = (s) =>
  String(s).replace(/<[^>]+>/g, '').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
