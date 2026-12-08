import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate } from '../lib/aggregate.mjs';

const e = (name, team, positions, rank) => ({ name, team, positions, rank });
const src = (id, entries, weight = 1) => ({ id, name: id, weight, entries });

test('merges the same player across sources despite different spellings', () => {
  const { players } = aggregate({
    sport: 'nfl',
    sources: [
      src('fantasypros', [e("Ja'Marr Chase", 'CIN', ['WR'], 1), e('Kenneth Walker III', 'KC', ['RB'], 2)]),
      src('espn', [e('Jamarr Chase', 'CIN', ['WR'], 2), e('Kenneth Walker', 'KC', ['RB'], 1)]),
      src('mfl', [e('Chase, Ja\'Marr'.replace(/^(.*), (.*)$/, '$2 $1'), 'CIN', ['WR'], 1), e('Ken Walker', 'KC', ['RB'], 2)]),
    ],
  });
  assert.equal(players.length, 2);
  const chase = players.find((p) => p.name === "Ja'Marr Chase");
  assert.equal(chase.n, 3);
  assert.equal(chase.mean, 1.3);
});

test('consensus order, overall and positional ranks', () => {
  const { players } = aggregate({
    sport: 'nfl',
    sources: [
      src('a', [e('Q One', 'BUF', ['QB'], 1), e('R One', 'DET', ['RB'], 2), e('W One', 'CIN', ['WR'], 3), e('R Two', 'ATL', ['RB'], 4)]),
      src('b', [e('R One', 'DET', ['RB'], 1), e('Q One', 'BUF', ['QB'], 2), e('W One', 'CIN', ['WR'], 3), e('R Two', 'ATL', ['RB'], 4)]),
    ],
  });
  assert.deepEqual(players.map((p) => p.name), ['Q One', 'R One', 'W One', 'R Two']);
  assert.deepEqual(players.map((p) => p.rank), [1, 2, 3, 4]);
  assert.deepEqual(players.map((p) => `${p.pos}${p.posRank}`), ['QB1', 'RB1', 'WR1', 'RB2']);
});

test('weights pull the consensus toward heavier sources', () => {
  const { players } = aggregate({
    sport: 'nfl',
    sources: [
      src('a', [e('X Man', 'DET', ['RB'], 1), e('Y Man', 'DET', ['WR'], 2)], 1),
      src('b', [e('Y Man', 'DET', ['WR'], 1), e('X Man', 'DET', ['RB'], 2)], 0.5),
    ],
  });
  assert.equal(players[0].name, 'X Man');
  assert.equal(players[0].mean, 1.3);
});

test('players found in only one source are dropped and reported as orphans', () => {
  const { players, orphans } = aggregate({
    sport: 'nfl',
    sources: [
      src('a', [e('Real Guy', 'DET', ['RB'], 1), e('Typo Gyu', 'DET', ['RB'], 2)]),
      src('b', [e('Real Guy', 'DET', ['RB'], 1)]),
      src('c', [e('Real Guy', 'DET', ['RB'], 1)]),
    ],
  });
  assert.deepEqual(players.map((p) => p.name), ['Real Guy']);
  assert.equal(orphans[0].name, 'Typo Gyu');
});

test('two NFL players with one name stay separate', () => {
  const { players } = aggregate({
    sport: 'nfl',
    sources: [
      src('a', [e('Josh Allen', 'BUF', ['QB'], 1), e('Josh Allen', 'JAX', ['K'], 90)]),
      src('b', [e('Josh Allen', 'BUF', ['QB'], 1), e('Josh Allen', 'JAX', ['K'], 80)]),
    ],
  });
  assert.equal(players.length, 2);
  assert.deepEqual(players.map((p) => p.pos).sort(), ['K', 'QB']);
});

test('team defenses match on team, whatever the site calls them', () => {
  const { players } = aggregate({
    sport: 'nfl',
    sources: [
      src('a', [e('Detroit Lions', 'DET', ['DST'], 5)]),
      src('b', [e('Lions D/ST', 'DET', ['DST'], 6)]),
    ],
  });
  assert.equal(players.length, 1);
  assert.equal(players[0].pos, 'DST');
});

test('position comes from the highest-priority source; team from a vote', () => {
  const { players } = aggregate({
    sport: 'nba',
    sources: [
      src('fantasypros', [e('Anthony Edwards', 'MIN', ['PG', 'SF', 'SG'], 1)]),
      src('espn', [e('Anthony Edwards', 'MIN', ['SG'], 1)]),
      src('cbs', [e('Anthony Edwards', 'MIN', ['SG'], 1)]),
    ],
  });
  assert.equal(players[0].pos, 'SG');
  assert.deepEqual(players[0].positions.sort(), ['PG', 'SF', 'SG']);
  assert.equal(players[0].team, 'MIN');
});

test('tiers break at real gaps and spread reflects disagreement', () => {
  const mk = (n, ranks) => ranks.map((r, i) => e(`P${n}${i}`, 'DET', ['RB'], r));
  const base = [1, 2, 3, 4, 5, 6, 30, 31, 32, 33];
  const { players } = aggregate({
    sport: 'nfl',
    sources: [src('a', mk('', base)), src('b', mk('', base)), src('c', mk('', base))],
  });
  const tiers = players.map((p) => p.tier);
  assert.ok(tiers[0] === tiers[1]);
  assert.ok(tiers[6] > tiers[5], 'big gap starts a new tier');
  assert.ok(players.every((p) => p.spread === 'locked' || p.spread === 'mixed' || p.spread === 'wild'));
  const wild = aggregate({
    sport: 'nfl',
    sources: [
      src('a', [e('A A', 'DET', ['RB'], 1), e('B B', 'DET', ['RB'], 30), e('C C', 'DET', ['RB'], 31), e('D D', 'DET', ['RB'], 32), e('E E', 'DET', ['RB'], 33)]),
      src('b', [e('A A', 'DET', ['RB'], 60), e('B B', 'DET', ['RB'], 30), e('C C', 'DET', ['RB'], 31), e('D D', 'DET', ['RB'], 32), e('E E', 'DET', ['RB'], 33)]),
    ],
  }).players;
  assert.equal(wild.find((p) => p.name === 'A A').spread, 'wild');
  assert.equal(wild.find((p) => p.name === 'C C').spread, 'locked');
});

test('depth limit and 0-100 score', () => {
  const list = Array.from({ length: 50 }, (_, i) => e(`Guy ${i}`, 'DET', ['RB'], i + 1));
  const { players } = aggregate({ sport: 'nfl', sources: [src('a', list), src('b', list)], depth: 20 });
  assert.equal(players.length, 20);
  assert.equal(players[0].score, 100);
  assert.ok(players[19].score < players[0].score && players[19].score >= 0);
});
