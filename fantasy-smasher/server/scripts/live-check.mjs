// Runs the real thing against the real sites and prints what came back.
//   node scripts/live-check.mjs [sport] [scoring]
import { getRankings } from '../lib/rankings.mjs';
import { SPORTS } from '../lib/config.mjs';

const [sport = 'nfl', scoring = SPORTS[sport ?? 'nfl'].scorings[0]] = process.argv.slice(2);
const t0 = Date.now();
const r = await getRankings({ sport, scoring });
console.log(`\n${sport.toUpperCase()} / ${scoring} / season ${r.season}   (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
for (const s of r.sources) console.log(`  ${s.ok ? 'ok  ' : 'FAIL'} ${s.name.padEnd(18)} ${s.ok ? String(s.count).padStart(4) + ' players  ' + (s.updated ?? '') : s.error}`);
console.log(`  ${r.sourcesOk}/${r.sourcesTotal} sources, ${r.players.length} players\n`);
const names = Object.fromEntries(r.sources.map((s) => [s.id, s.name]));
for (const p of r.players.slice(0, 25)) {
  const rk = Object.entries(p.ranks).map(([k, v]) => `${k}:${v}`).join(' ');
  console.log(`${String(p.rank).padStart(3)} ${p.name.padEnd(26)} ${p.pos.padEnd(3)} ${p.team.padEnd(4)} ${p.pos}${p.posRank} T${p.tier}/${p.posTier} s${p.score} ${p.spread.padEnd(6)} σ${p.std}  ${rk}`);
}
const dist = {};
for (const p of r.players) dist[p.spread] = (dist[p.spread] ?? 0) + 1;
console.log('\nspread mix', dist, '| tiers', Math.max(...r.players.map((p) => p.tier)));
const perPos = {};
for (const p of r.players) perPos[p.pos] = (perPos[p.pos] ?? 0) + 1;
console.log('by position', perPos);
console.log('orphans (top-100 in one source, matched nowhere else):', r.orphans.length);
for (const o of r.orphans.slice(0, 25)) console.log('  ', o.source, o.rank, o.name);
void names;
