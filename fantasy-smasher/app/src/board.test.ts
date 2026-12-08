import test from 'node:test';
import assert from 'node:assert/strict';
import { availability, buildRows, countByPosition, filterPlayers, headline, insights, movementOf, mySquad, setAvailability, timeAgo } from './board.ts';
import type { DraftState, Player } from './types.ts';

const mk = (id: string, pos: string, rank: number, extra: Partial<Player> = {}): Player => ({
  id, name: id.toUpperCase(), team: 'DET', pos, positions: [pos], rank, posRank: rank, mean: rank, std: 1, n: 3,
  score: 50, tier: Math.ceil(rank / 2), posTier: 1, spread: 'mixed', ranks: { a: rank, b: rank + 2 }, ...extra,
});
const players = [mk('x', 'RB', 1), mk('y', 'WR', 2, { spread: 'wild' }), mk('z', 'RB', 3), mk('é', 'QB', 4, { name: 'José Álvarez' })];
const none: DraftState = { taken: [], mine: [] };
const f = { tab: 'ALL', query: '', hideTaken: false, only: 'all' as const };

test('draft state moves a player between open, taken and mine', () => {
  let d = setAvailability(none, 'x', 'taken');
  assert.equal(availability(d, 'x'), 'taken');
  d = setAvailability(d, 'x', 'mine');
  assert.deepEqual(d, { taken: [], mine: ['x'] });
  d = setAvailability(d, 'x', 'open');
  assert.deepEqual(d, none);
});

test('filters by position, accent-insensitive search, drafted and debates', () => {
  assert.deepEqual(filterPlayers(players, none, { ...f, tab: 'RB' }).map((p) => p.id), ['x', 'z']);
  assert.deepEqual(filterPlayers(players, none, { ...f, query: 'jose alv' }).map((p) => p.id), ['é']);
  assert.deepEqual(filterPlayers(players, none, { ...f, query: 'det' }).length, 4);
  const d = setAvailability(none, 'x', 'taken');
  assert.equal(filterPlayers(players, d, { ...f, hideTaken: true }).length, 3);
  assert.equal(filterPlayers(players, d, { ...f, hideTaken: false }).length, 4);
  assert.deepEqual(filterPlayers(players, none, { ...f, only: 'debates' }).map((p) => p.id), ['y']);
  const m = setAvailability(none, 'z', 'mine');
  assert.deepEqual(filterPlayers(players, m, { ...f, only: 'mine' }).map((p) => p.id), ['z']);
  assert.deepEqual(filterPlayers(players, m, { ...f, only: 'mine', hideTaken: true }).map((p) => p.id), ['z']);
});

test('tier headers sit before each tier with the visible count', () => {
  const rows = buildRows(players, 'ALL');
  assert.deepEqual(rows.map((r) => (r.kind === 'tier' ? `T${r.tier}x${r.count}` : r.player.id)), ['T1x2', 'x', 'y', 'T2x2', 'z', 'é']);
  assert.deepEqual(buildRows(players, 'ALL', false).map((r) => r.kind), ['player', 'player', 'player', 'player']);
  const pos = buildRows(players.filter((p) => p.pos === 'RB'), 'RB');
  assert.equal(pos[0].kind, 'tier');
  assert.equal(pos.length, 3);
});

test('movement is positive when a player climbs', () => {
  assert.equal(movementOf({ x: 4 }, players[0]), 3);
  assert.equal(movementOf({ x: 1 }, players[0]), 0);
  assert.equal(movementOf({}, players[0]), 0);
  assert.equal(movementOf(undefined, players[0]), 0);
});

test('insights name the highest and lowest source', () => {
  const p = mk('x', 'RB', 10, { mean: 11, ranks: { a: 10, b: 16, c: 7 } });
  const ins = insights(p, [{ id: 'a', name: 'ESPN', ok: true }, { id: 'b', name: 'Yahoo', ok: true }]);
  assert.deepEqual(ins.views.map((v) => v.name), ['c', 'ESPN', 'Yahoo']);
  assert.equal(ins.gap, 9);
  assert.equal(ins.views[0].delta, 4);
  assert.match(headline(p, ins), /c is highest at #7; Yahoo is lowest at #16/);
  const tight = mk('y', 'RB', 3, { ranks: { a: 3, b: 3 } });
  assert.match(headline(tight, insights(tight, [])), /Nobody is arguing/);
  assert.match(headline(mk('s', 'RB', 3, { n: 1, ranks: { a: 3 } }), insights(mk('s', 'RB', 3, { n: 1, ranks: { a: 3 } }), [])), /Only one source/);
});

test('counts and squad grouping follow position order', () => {
  assert.deepEqual(countByPosition(players, ['QB', 'RB', 'WR', 'TE']), { ALL: 4, QB: 1, RB: 2, WR: 1, TE: 0 });
  const d: DraftState = { taken: [], mine: ['z', 'y', 'x'] };
  assert.deepEqual(mySquad(players, d, ['QB', 'RB', 'WR']).map((g) => `${g.pos}:${g.players.length}`), ['RB:2', 'WR:1']);
});

test('timeAgo', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  assert.equal(timeAgo('2026-12-08T11:59:30Z', now), 'just now');
  assert.equal(timeAgo('2026-12-08T11:50:00Z', now), '10 min ago');
  assert.equal(timeAgo('2026-12-08T09:00:00Z', now), '3 hr ago');
  assert.equal(timeAgo('2026-12-06T12:00:00Z', now), '2 days ago');
});
