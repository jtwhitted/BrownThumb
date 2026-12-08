import { SPORTS, currentSeason, validate } from './config.mjs';
import { providersFor } from './sources/index.mjs';
import { aggregate } from './aggregate.mjs';

const TTL_MS = 15 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 45 * 1000;
const cache = new Map(); // key -> { at, value }
const inflight = new Map();

const SOURCE_ORDER = ['fantasypros', 'espn', 'cbs', 'yahoo'];

/**
 * Fetch every source for a sport + scoring style, merge them, and describe what happened.
 * Results are cached for 15 minutes. refresh=true skips the cache, but at most once every 45 seconds
 * per sport/scoring so a button-mashing phone can't hammer the sites we read from.
 */
export async function getRankings({ sport, scoring, refresh = false, now = Date.now(), providers = providersFor(sport) }) {
  const bad = validate(sport, scoring);
  if (bad) {
    const e = new Error(bad);
    e.status = 400;
    throw e;
  }
  const key = `${sport}:${scoring}`;
  const hit = cache.get(key);
  if (hit) {
    const age = now - hit.at;
    const fresh = age < TTL_MS;
    const mayRefresh = refresh && age >= REFRESH_COOLDOWN_MS;
    if (fresh && !mayRefresh) return { ...hit.value, cache: { hit: true, ageSec: Math.round(age / 1000), throttled: refresh } };
  }
  if (inflight.has(key)) return inflight.get(key);

  const job = build({ sport, scoring, now, providers })
    .then((value) => {
      // Don't let a total outage overwrite good cached data.
      if (value.sources.some((s) => s.ok) || !hit) cache.set(key, { at: now, value });
      else return { ...hit.value, cache: { hit: true, ageSec: Math.round((now - hit.at) / 1000), stale: true } };
      return { ...value, cache: { hit: false, ageSec: 0 } };
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

export function clearCache() {
  cache.clear();
}

async function build({ sport, scoring, now, providers }) {
  const season = currentSeason(sport, new Date(now));
  const ctx = { sport, scoring, season };

  const settled = await Promise.all(
    providers.map(async (p) => {
      try {
        return { provider: p, sources: await withTimeout(p.run(ctx), 45000) };
      } catch (error) {
        return { provider: p, error: error?.message ?? String(error) };
      }
    }),
  );

  const report = [];
  const good = [];
  for (const r of settled) {
    const declared = r.provider.outputs(sport);
    if (r.error) {
      for (const d of declared) report.push({ id: d.id, name: d.name, ok: false, error: r.error });
      continue;
    }
    for (const s of r.sources) {
      good.push(s);
      report.push({ id: s.id, name: s.name, ok: true, count: s.entries.length, updated: s.updated, note: s.note, scoringAware: s.scoringAware, weight: s.weight });
    }
    // A provider can succeed overall yet leave out one of the sources it promised (a column that went away).
    for (const d of declared) {
      if (!r.sources.some((s) => s.id === d.id)) report.push({ id: d.id, name: d.name, ok: false, error: 'No data in the latest response' });
    }
  }

  good.sort((a, b) => orderOf(a.id) - orderOf(b.id));
  const merged = good.length
    ? aggregate({ sport, sources: good })
    : { players: [], orphans: [] };

  return {
    sport,
    scoring,
    season: season.label,
    generatedAt: new Date(now).toISOString(),
    positions: SPORTS[sport].positions,
    sources: report,
    sourcesOk: report.filter((s) => s.ok).length,
    sourcesTotal: report.length,
    players: merged.players,
    orphans: merged.orphans,
  };
}

const orderOf = (id) => {
  const i = SOURCE_ORDER.indexOf(id);
  return i < 0 ? SOURCE_ORDER.length : i;
};

function withTimeout(promise, ms) {
  let t;
  return Promise.race([
    promise,
    new Promise((_, rej) => {
      t = setTimeout(() => rej(new Error('timed out')), ms);
    }),
  ]).finally(() => clearTimeout(t));
}
