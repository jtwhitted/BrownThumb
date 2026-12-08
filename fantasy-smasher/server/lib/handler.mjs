import { getRankings } from './rankings.mjs';
import { SPORTS } from './config.mjs';

/** Shared by the local server and the Vercel function. query is a plain object of strings. */
export async function handleRankings(query = {}) {
  const sport = String(query.sport ?? '').toLowerCase();
  const scoring = String(query.scoring ?? '').toLowerCase();
  const refresh = query.refresh === '1' || query.refresh === 'true';
  try {
    const data = await getRankings({ sport, scoring, refresh });
    // Phones may reuse an answer for a minute; the server's own cache covers the rest.
    return { status: 200, headers: { 'cache-control': refresh ? 'no-store' : 'public, max-age=60, s-maxage=300' }, json: data };
  } catch (e) {
    if (e?.status === 400) return { status: 400, headers: {}, json: { error: e.message, code: 'bad_request' } };
    console.error('rankings failed:', e);
    return { status: 502, headers: {}, json: { error: 'Could not build rankings right now.', code: 'failed' } };
  }
}

export const options = () => ({
  sports: Object.fromEntries(Object.entries(SPORTS).map(([k, v]) => [k, { positions: v.positions, scorings: v.scorings }])),
});
