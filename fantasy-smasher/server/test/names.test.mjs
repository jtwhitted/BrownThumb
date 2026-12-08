import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeName, flipLastFirst, looseKey } from '../lib/names.mjs';
import { nflTeamFromDefenseName, canonTeam } from '../lib/teams.mjs';
import { canonPositions } from '../lib/positions.mjs';

test('normalizeName ignores accents, punctuation, suffixes and tags', () => {
  assert.equal(normalizeName("Ja'Marr Chase"), 'jamarr chase');
  assert.equal(normalizeName('Kenneth Walker III'), 'kenneth walker');
  assert.equal(normalizeName('Luka Dončić'), 'luka doncic');
  assert.equal(normalizeName('Shohei Ohtani (Batter)'), 'shohei ohtani');
  assert.equal(normalizeName('Mitch Marner'), normalizeName('Mitchell Marner'));
  assert.equal(normalizeName('A.J. Brown'), 'aj brown');
});

test('flipLastFirst handles MyFantasyLeague names', () => {
  assert.equal(flipLastFirst('Gibbs, Jahmyr'), 'Jahmyr Gibbs');
  assert.equal(flipLastFirst('Jahmyr Gibbs'), 'Jahmyr Gibbs');
});

test('looseKey is last name plus first initial', () => {
  assert.equal(looseKey('Ken Walker III'), 'walker|k');
});

test('team defenses resolve from every spelling the sites use', () => {
  for (const s of ['Detroit Lions', 'Lions D/ST', 'Lions, Detroit', 'Detroit Lions DST']) {
    assert.equal(nflTeamFromDefenseName(s), 'DET', s);
  }
  assert.equal(nflTeamFromDefenseName('Not A Team'), undefined);
});

test('team abbreviations are unified per sport', () => {
  assert.equal(canonTeam('nfl', 'WAS'), 'WSH');
  assert.equal(canonTeam('nba', 'UTH'), 'UTA');
  assert.equal(canonTeam('nba', 'NOR'), 'NOP');
  assert.equal(canonTeam('nhl', 'TBL'), 'TB');
  assert.equal(canonTeam('nfl', ''), 'FA');
});

test('canonPositions keeps only positions the sport uses', () => {
  assert.deepEqual(canonPositions('mlb', 'SP,DH'), ['SP', 'DH']);
  assert.deepEqual(canonPositions('mlb', 'LF,CF,RF'), ['OF']);
  assert.deepEqual(canonPositions('nfl', 'DEF'), ['DST']);
  assert.deepEqual(canonPositions('nfl', 'RB1'), ['RB']);
  assert.deepEqual(canonPositions('nhl', 'C,F'), ['C']);
  assert.deepEqual(canonPositions('nba', ['PG', 'SG']), ['PG', 'SG']);
});
