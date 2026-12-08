import { get } from '../http.mjs';
import { canonTeam, nflTeamFromDefenseName } from '../teams.mjs';
import { canonPositions } from '../positions.mjs';
import { flipLastFirst } from '../names.mjs';

const BASE = (year) => `https://api.myfantasyleague.com/${year}/export`;
const adpUrl = (year, ppr) =>
  `${BASE(year)}?TYPE=adp&PERIOD=ALL&FCOUNT=12&IS_PPR=${ppr}&IS_KEEPER=N&IS_MOCK=0&DETAIL=&JSON=1`;

export const provider = {
  id: 'mfl',
  sports: ['nfl'],
  outputs: () => [{ id: 'mfl', name: 'MyFantasyLeague', weight: 1 }],
  async run({ scoring, season }) {
    const year = season.year;
    const [players, a, b] = await Promise.all([
      get(`${BASE(year)}?TYPE=players&DETAILS=0&JSON=1`, { as: 'json', timeoutMs: 25000 }),
      get(adpUrl(year, scoring === 'ppr' ? 1 : 0), { as: 'json' }),
      // Half-PPR: MFL has no such list, so average its standard and PPR lists.
      scoring === 'half' ? get(adpUrl(year, 1), { as: 'json' }) : Promise.resolve(null),
    ]);
    return [{
      id: 'mfl', name: 'MyFantasyLeague', weight: 1, scoringAware: true,
      entries: parseMfl(players, b ? [a, b] : [a]), updated: null,
      note: `ADP from ${a?.adp?.totalDrafts ?? '?'} MyFantasyLeague drafts`,
    }];
  },
};

export function parseMfl(playersJson, adpJsons) {
  const byId = new Map((playersJson?.players?.player ?? []).map((p) => [p.id, p]));
  const totals = new Map(); // id -> [sum, count]
  for (const j of adpJsons) {
    const list = j?.adp?.player;
    if (!Array.isArray(list)) throw new Error('MyFantasyLeague has no ADP posted yet');
    for (const p of list) {
      const v = Number(p.averagePick);
      if (!(v > 0)) continue;
      const t = totals.get(p.id) ?? [0, 0];
      totals.set(p.id, [t[0] + v, t[1] + 1]);
    }
  }
  const rows = [];
  for (const [id, [sum, n]] of totals) {
    const meta = byId.get(id);
    if (!meta) continue;
    const isDef = /^def/i.test(meta.position ?? '');
    const name = isDef ? meta.name : flipLastFirst(meta.name);
    const positions = canonPositions('nfl', meta.position === 'PK' ? 'K' : meta.position);
    if (!positions.length) continue;
    rows.push({
      name,
      team: isDef ? (nflTeamFromDefenseName(meta.name) ?? canonTeam('nfl', meta.team)) : canonTeam('nfl', meta.team),
      positions,
      adp: sum / n,
    });
  }
  if (!rows.length) throw new Error('MyFantasyLeague returned no usable ADP rows');
  rows.sort((x, y) => x.adp - y.adp);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
