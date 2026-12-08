import { normalizeName, looseKey } from './names.mjs';
import { SPORTS } from './config.mjs';

// Which site's opinion wins when sources disagree about a player's position or spelling.
const POSITION_PRIORITY = ['espn', 'cbs', 'yahoo', 'fantasypros'];
const NAME_PRIORITY = ['fantasypros', 'espn', 'cbs', 'yahoo'];

const rankOf = (list, id) => {
  const i = list.indexOf(id);
  return i < 0 ? list.length : i;
};

/**
 * Merge every source's list into one consensus list.
 *
 * sources: [{ id, name, weight, entries: [{ name, team, positions, rank }] }]
 * Returns { players, orphans } where players are sorted best-first and carry
 * overall rank, positional rank, tiers, a 0-100 "smash score" and how much the sources disagree.
 */
export function aggregate({ sport, sources, depth = SPORTS[sport].depth }) {
  const byKey = new Map();
  const byLoose = new Map();
  const players = [];

  const newPlayer = (key, e) => {
    const p = { key, views: [], ranks: {} };
    players.push(p);
    byKey.set(key, p);
    return p;
  };

  for (const src of sources) {
    for (const e of src.entries) {
      const isDst = e.positions.includes('DST');
      const nameKey = isDst && e.team !== 'FA' ? `dst|${e.team}` : normalizeName(e.name);
      if (!nameKey) continue;
      const loose = isDst ? null : `${looseKey(e.name)}|${e.team}`;

      let p = byKey.get(nameKey);
      // Two different NFL players can share a name ("Josh Allen"); position tells them apart.
      if (p && sport === 'nfl' && !isDst && !overlaps(p, e)) {
        const alt = `${nameKey}|${e.positions[0] ?? '?'}`;
        p = byKey.get(alt) ?? newPlayer(alt, e);
      }
      if (!p && loose && e.team !== 'FA') {
        const cand = byLoose.get(loose);
        if (cand && cand.ranks[src.id] === undefined) p = cand;
      }
      if (!p) p = newPlayer(nameKey, e);
      if (loose && e.team !== 'FA' && !byLoose.has(loose)) byLoose.set(loose, p);

      const prev = p.ranks[src.id];
      if (prev === undefined || e.rank < prev) p.ranks[src.id] = e.rank;
      p.views.push({ src: src.id, name: e.name, team: e.team, positions: e.positions });
    }
  }

  const weightOf = Object.fromEntries(sources.map((s) => [s.id, s.weight ?? 1]));
  const sourceCount = sources.length;
  const minSources = sourceCount >= 3 ? 2 : 1;
  const valid = new Set(SPORTS[sport].positions);

  const rows = [];
  const orphans = [];
  for (const p of players) {
    const ids = Object.keys(p.ranks);
    if (ids.length < minSources) {
      for (const id of ids) if (p.ranks[id] <= 100) orphans.push({ name: p.views[0].name, source: id, rank: p.ranks[id] });
      continue;
    }
    let wsum = 0;
    let total = 0;
    for (const id of ids) {
      wsum += weightOf[id];
      total += weightOf[id] * p.ranks[id];
    }
    const mean = total / wsum;
    const vals = ids.map((id) => p.ranks[id]);
    const mu = vals.reduce((a, b) => a + b, 0) / vals.length;
    const std = vals.length > 1 ? Math.sqrt(vals.reduce((a, b) => a + (b - mu) ** 2, 0) / vals.length) : 0;

    const views = [...p.views].sort((a, b) => rankOf(NAME_PRIORITY, a.src) - rankOf(NAME_PRIORITY, b.src));
    const name = views[0].name;
    const team = vote(p.views.map((v) => v.team).filter((t) => t && t !== 'FA')) ?? 'FA';

    const posViews = [...p.views].sort((a, b) => rankOf(POSITION_PRIORITY, a.src) - rankOf(POSITION_PRIORITY, b.src));
    const primary = posViews.flatMap((v) => v.positions).find((x) => valid.has(x));
    if (!primary) continue;
    const eligible = [...new Set(posViews.flatMap((v) => v.positions))].filter((x) => valid.has(x));

    rows.push({
      id: p.key.replace(/[^a-z0-9|]+/g, '-').replace(/\|/g, '_'),
      name, team, pos: primary, positions: eligible,
      mean, std, n: ids.length, ranks: p.ranks,
    });
  }

  rows.sort((a, b) => a.mean - b.mean || b.n - a.n || Math.min(...Object.values(a.ranks)) - Math.min(...Object.values(b.ranks)) || a.name.localeCompare(b.name));
  const top = rows.slice(0, depth);

  const posCounter = {};
  top.forEach((r, i) => {
    r.rank = i + 1;
    posCounter[r.pos] = (posCounter[r.pos] ?? 0) + 1;
    r.posRank = posCounter[r.pos];
    r.score = Math.max(0, Math.round(100 * (1 - Math.log(r.mean) / Math.log(depth + 1))));
    r.mean = round1(r.mean);
    r.std = round1(r.std);
  });
  labelSpreads(top);
  assignTiers(top, 'tier', top);
  for (const pos of SPORTS[sport].positions) assignTiers(top.filter((r) => r.pos === pos), 'posTier', top);

  return { players: top, orphans };
}

const overlaps = (p, e) => {
  const known = new Set(p.views.flatMap((v) => v.positions));
  return known.size === 0 || e.positions.length === 0 || e.positions.some((x) => known.has(x));
};

function vote(list) {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) ?? 0) + 1);
  let best;
  for (const [k, c] of counts) if (!best || c > best[1]) best = [k, c];
  return best?.[0];
}

const round1 = (x) => Math.round(x * 10) / 10;

/**
 * How much the sources disagree about a player. The raw measure is the standard deviation of
 * their ranks, judged relative to how deep in the list the player is (a 10-spot gap matters at
 * pick 5 and not at pick 150). The label is then relative to the rest of the board, so every
 * sport gets a similar mix: the quietest quarter are "locked", the most disputed fifth are "wild".
 */
export const disagreement = (std, mean) => std / (1.5 + 0.1 * mean);

function labelSpreads(rows) {
  const multi = rows.filter((r) => r.n > 1).map((r) => disagreement(r.std, r.mean)).sort((a, b) => a - b);
  const at = (q) => multi[Math.min(multi.length - 1, Math.floor(q * multi.length))];
  const lo = at(0.25);
  const hi = at(0.8);
  for (const r of rows) {
    if (r.n < 2) r.spread = 'solo';
    else {
      const d = disagreement(r.std, r.mean);
      r.spread = d <= lo ? 'locked' : d >= hi ? 'wild' : 'mixed';
    }
  }
}

/** A new tier starts when the next player is further from the tier's first player than the tier is wide. */
function assignTiers(list, field, all) {
  const width = (anchor) => 2 + 0.12 * anchor;
  let tier = 0;
  let anchor = null;
  let last = null;
  for (const r of list) {
    if (anchor === null || r.mean - anchor > width(anchor) || r.mean - last > width(anchor) * 0.75) {
      tier += 1;
      anchor = r.mean;
    }
    r[field] = tier;
    last = r.mean;
  }
}
