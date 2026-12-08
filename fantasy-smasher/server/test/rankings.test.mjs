import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getRankings, clearCache } from '../lib/rankings.mjs';
import { currentSeason, validate } from '../lib/config.mjs';

const list = (...names) => names.map((n, i) => ({ name: n, team: 'DET', positions: ['RB'], rank: i + 1 }));
const provider = (id, entries, { fail } = {}) => ({
  id, sports: ['nfl'], calls: 0,
  outputs: () => [{ id, name: id.toUpperCase(), weight: 1 }],
  async run() {
    this.calls++;
    if (fail) throw new Error(fail);
    return [{ id, name: id.toUpperCase(), weight: 1, entries, updated: null, note: '' }];
  },
});

beforeEach(() => clearCache());

test('validate and currentSeason', () => {
  assert.match(validate('golf', 'ppr'), /Unknown sport/);
  assert.match(validate('nfl', 'categories'), /isn't offered/);
  assert.equal(validate('nfl', 'half'), null);
  assert.equal(currentSeason('nfl', new Date('2026-12-08')).label, '2026');
  assert.equal(currentSeason('nfl', new Date('2027-01-20')).label, '2026');
  assert.equal(currentSeason('nfl', new Date('2027-04-01')).label, '2027');
  assert.equal(currentSeason('nba', new Date('2026-12-08')).label, '2026-27');
  assert.equal(currentSeason('nba', new Date('2026-12-08')).year, 2027);
  assert.equal(currentSeason('nhl', new Date('2027-03-01')).label, '2026-27');
  assert.equal(currentSeason('mlb', new Date('2026-06-01')).label, '2026');
});

test('reports each source, survives a failing one, and merges the rest', async () => {
  const providers = [provider('a', list('X', 'Y')), provider('b', list('Y', 'X')), provider('c', list('X', 'Y')), provider('d', [], { fail: 'HTTP 503' })];
  const r = await getRankings({ sport: 'nfl', scoring: 'ppr', providers });
  assert.equal(r.sourcesOk, 3);
  assert.equal(r.sourcesTotal, 4);
  assert.deepEqual(r.sources.find((s) => s.id === 'd'), { id: 'd', name: 'D', ok: false, error: 'HTTP 503' });
  assert.deepEqual(r.players.map((p) => p.name), ['X', 'Y']);
});

test('caches for 15 minutes; refresh is honoured only after a short cooldown', async () => {
  const p = provider('a', list('X'));
  const mk = (extra) => getRankings({ sport: 'nfl', scoring: 'ppr', providers: [p], ...extra });
  const t0 = 1_000_000;
  await mk({ now: t0 });
  const again = await mk({ now: t0 + 60_000 });
  assert.equal(p.calls, 1);
  assert.equal(again.cache.hit, true);
  const mashed = await mk({ now: t0 + 10_000, refresh: true });
  assert.equal(p.calls, 1);
  assert.equal(mashed.cache.throttled, true);
  const fresh = await mk({ now: t0 + 60_000, refresh: true });
  assert.equal(p.calls, 2);
  assert.equal(fresh.cache.hit, false);
  await mk({ now: t0 + 60_000 + 16 * 60_000 });
  assert.equal(p.calls, 3);
});

test('a total outage does not wipe good cached data', async () => {
  const good = provider('a', list('X'));
  const t0 = 5_000_000;
  await getRankings({ sport: 'nfl', scoring: 'ppr', providers: [good], now: t0 });
  const bad = provider('a', [], { fail: 'HTTP 500' });
  const r = await getRankings({ sport: 'nfl', scoring: 'ppr', providers: [bad], now: t0 + 120_000, refresh: true });
  assert.equal(r.cache.stale, true);
  assert.equal(r.players.length, 1);
});

test('bad input is a 400', async () => {
  await assert.rejects(() => getRankings({ sport: 'nfl', scoring: 'nope' }), (e) => e.status === 400);
});
