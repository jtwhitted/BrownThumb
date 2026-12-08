import { get } from '../http.mjs';
import { canonTeam, nflTeamFromDefenseName } from '../teams.mjs';
import { canonPositions } from '../positions.mjs';

const FORMAT = { standard: 'standard', half: 'half-ppr', ppr: 'ppr' };

export const provider = {
  id: 'ffc',
  sports: ['nfl'],
  outputs: () => [{ id: 'ffc', name: 'FF Calculator', weight: 1 }],
  async run({ scoring, season }) {
    const json = await get(
      `https://fantasyfootballcalculator.com/api/v1/adp/${FORMAT[scoring]}?teams=12&year=${season.year}`,
      { as: 'json', timeoutMs: 20000 },
    );
    return [{
      id: 'ffc', name: 'FF Calculator', weight: 1, scoringAware: true,
      entries: parseFfc(json, season), updated: json?.meta?.end_date ? `drafts through ${json.meta.end_date}` : null,
      note: `ADP from ${json?.meta?.total_drafts ?? '?'} real 12-team drafts`,
    }];
  },
};

export function parseFfc(json, season) {
  if (json?.status !== 'Success' || !Array.isArray(json.players)) throw new Error('Fantasy Football Calculator returned no ADP');
  const start = String(json.meta?.start_date ?? '');
  if (start && !start.startsWith(String(season.year))) throw new Error(`Fantasy Football Calculator has no ${season.year} ADP yet`);
  const rows = json.players
    .map((p) => {
      const isDef = p.position === 'DEF';
      return {
        name: p.name,
        team: isDef ? (nflTeamFromDefenseName(p.name) ?? canonTeam('nfl', p.team)) : canonTeam('nfl', p.team),
        positions: canonPositions('nfl', p.position),
        adp: Number(p.adp),
      };
    })
    .filter((r) => r.name && r.adp > 0)
    .sort((a, b) => a.adp - b.adp);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
