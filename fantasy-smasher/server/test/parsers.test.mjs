import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEspn } from '../lib/sources/espn.mjs';
import { parseEcr, parseAdp } from '../lib/sources/fantasypros.mjs';
import { parseCbs } from '../lib/sources/cbs.mjs';
import { parseFfc } from '../lib/sources/ffc.mjs';
import { parseMfl } from '../lib/sources/mfl.mjs';

const season = (year, label = String(year)) => ({ year, startYear: year, label });

test('ESPN: uses the rank list for the scoring style and blends for half PPR', () => {
  const data = { players: [
    { player: { fullName: 'A One', defaultPositionId: 2, proTeamId: 8, draftRanksByRankType: { STANDARD: { rank: 1 }, PPR: { rank: 3 } } } },
    { player: { fullName: 'B Two', defaultPositionId: 3, proTeamId: 6, draftRanksByRankType: { STANDARD: { rank: 3 }, PPR: { rank: 1 } } } },
    { player: { fullName: 'C Three', defaultPositionId: 4, proTeamId: 0, draftRanksByRankType: { STANDARD: { rank: 2 }, PPR: { rank: 2 } } } },
    { player: { fullName: 'Unranked', defaultPositionId: 4, proTeamId: 0, draftRanksByRankType: {} } },
  ] };
  assert.deepEqual(parseEspn(data, 'nfl', ['STANDARD']).map((p) => p.name), ['A One', 'C Three', 'B Two']);
  assert.deepEqual(parseEspn(data, 'nfl', ['PPR']).map((p) => p.name), ['B Two', 'C Three', 'A One']);
  const half = parseEspn(data, 'nfl', ['STANDARD', 'PPR']);
  assert.equal(half.length, 3);
  assert.equal(half[0].team === 'DET' || half[0].team === 'DAL', true);
  assert.equal(half.find((p) => p.name === 'C Three').team, 'FA');
  assert.deepEqual(half.find((p) => p.name === 'A One').positions, ['RB']);
});

const ecrPage = (year) => `<script>
    var ecrData = {"sport":"NFL","year":"${year}","last_updated":"9\\/10","total_experts":183,"players":[
    {"player_name":"Ja'Marr Chase","player_team_id":"CIN","player_position_id":"WR","player_positions":"WR","rank_ecr":1},
    {"player_name":"Jahmyr Gibbs","player_team_id":"DET","player_position_id":"RB","player_positions":"RB","rank_ecr":"2"}]};
    var other = 1;</script>`;

test('FantasyPros ECR: parses the embedded JSON and insists on the current season', () => {
  const { entries, updated, experts } = parseEcr(ecrPage(2026), 'nfl', season(2026));
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[1], { name: 'Jahmyr Gibbs', team: 'DET', positions: ['RB'], rank: 2 });
  assert.equal(updated, 'updated 9/10');
  assert.equal(experts, 183);
  assert.throws(() => parseEcr(ecrPage(2025), 'nfl', season(2026)), /still showing 2025/);
  assert.throws(() => parseEcr('<html></html>', 'nfl', season(2026)), /layout/);
});

// Real FantasyPros markup leaves <tr> unclosed and differs per sport.
const nbaAdp = (title) => `<title>${title}</title><table id="data"><thead><tr><th>Rank</th><th class="player-label">Player</th><th>Yahoo</th><th>ESPN</th><th>AVG</th></tr></thead><tbody>
<tr><td>1</td> <td class="player-label"><a class="player-name fp-player-link" fp-player-name="Nikola Jokic">Nikola Jokic</a> <small>(DEN - C)</small></td> <td>2</td> <td>1</td> <td>1.5</td>
<tr><td>2</td> <td class="player-label"><a class="player-name fp-player-link" fp-player-name="Luka Doncic">Luka Doncic</a> <small>(LAL - PG,SG)</small></td> <td>1</td> <td>2</td> <td>1.5</td>
<tr><td>3</td> <td class="player-label"><a class="player-name fp-player-link" fp-player-name="Free Agent Guy">Free Agent Guy</a> <small>(SF)</small></td> <td>3</td> <td>-</td> <td>3.0</td>
</tbody></table>`;

test('FantasyPros ADP (NBA): one source per site column, ranked by that site\'s ADP', () => {
  const out = parseAdp(nbaAdp('ADP - Fantasy Basketball 2026-27 | FantasyPros'), 'nba', season(2027, '2026-27'));
  assert.deepEqual(out.map((s) => s.id), ['yahoo', 'espn-adp']);
  const yahoo = out.find((s) => s.id === 'yahoo');
  assert.deepEqual(yahoo.entries.map((x) => `${x.rank}:${x.name}`), ['1:Luka Doncic', '2:Nikola Jokic', '3:Free Agent Guy']);
  assert.deepEqual(yahoo.entries[0].positions, ['PG', 'SG']);
  assert.equal(yahoo.entries[2].team, 'FA');
  assert.equal(out.find((s) => s.id === 'espn-adp').entries.length, 2);
  assert.throws(() => parseAdp(nbaAdp('ADP - Fantasy Basketball 2025-26 | FantasyPros'), 'nba', season(2027, '2026-27')), /isn't showing/);
});

test('FantasyPros ADP (NHL): team and position live in separate cells', () => {
  const html = `<title>ADP - Fantasy Hockey 2026-27 | FantasyPros</title><table id="data"><thead><tr><th>Rank</th><th>Player Team</th><th>POS</th><th>Yahoo</th><th>ESPN</th><th>AVG</th></tr></thead><tbody>
  <tr><td>1</td> <td class="player-label"><a href="/x" class="player-name">Nathan MacKinnon</a> <small>COL</small></td> <td class="center">C1</td><td>2</td> <td>1</td> <td>1.5</td></tbody></table>`;
  const out = parseAdp(html, 'nhl', season(2027, '2026-27'));
  assert.equal(out[0].entries[0].team, 'COL');
  assert.deepEqual(out[0].entries[0].positions, ['C']);
});

test('CBS: reads the long name, position and team from the draft averages table', () => {
  const row = (rank, name, pos, team) => `<tr class="TableBase-bodyTr"><td class="TableBase-bodyTd "> ${rank} </td><td class="TableBase-bodyTd "><span class="CellPlayerName--short"><span class=""><a href="/x">J. X</a><span class="CellPlayerName-position"> ${pos} </span><span class="CellPlayerName-team"> ${team} </span></span></span><span class="CellPlayerName--long"><span class=""><a href="/x" class="">${name}</a><span class="CellPlayerName-position"> ${pos} </span><span class="CellPlayerName-team"> ${team} </span></span></span></td></tr>`;
  const html = `<table class="TableBase-table"><tbody>${row(2, 'Bijan Robinson', 'RB', 'ATL')}${row(1, 'Jahmyr Gibbs', 'RB', 'DET')}${row(3, 'Detroit Lions', 'DST', 'DET')}</tbody></table>`;
  const out = parseCbs(html, 'nfl');
  assert.deepEqual(out.map((p) => p.name), ['Jahmyr Gibbs', 'Bijan Robinson', 'Detroit Lions']);
  assert.equal(out[2].team, 'DET');
  assert.throws(() => parseCbs('<html>no table</html>', 'nfl'), /no draft averages/);
});

test('Fantasy Football Calculator: orders by ADP and checks the season', () => {
  const json = { status: 'Success', meta: { start_date: '2026-09-08' }, players: [
    { name: 'Bijan Robinson', position: 'RB', team: 'ATL', adp: 2.1 },
    { name: 'Jahmyr Gibbs', position: 'RB', team: 'DET', adp: 1.5 },
    { name: 'Detroit Lions', position: 'DEF', team: 'DET', adp: 120 },
  ] };
  const out = parseFfc(json, season(2026));
  assert.deepEqual(out.map((p) => p.name), ['Jahmyr Gibbs', 'Bijan Robinson', 'Detroit Lions']);
  assert.deepEqual(out[2].positions, ['DST']);
  assert.throws(() => parseFfc(json, season(2027)), /no 2027 ADP/);
  assert.throws(() => parseFfc({ status: 'Fail' }, season(2026)), /no ADP/);
});

test('MyFantasyLeague: joins ids to names, flips "Last, First", averages two lists for half PPR', () => {
  const players = { players: { player: [
    { id: '1', name: 'Gibbs, Jahmyr', position: 'RB', team: 'DET' },
    { id: '2', name: 'Chase, Ja\'Marr', position: 'WR', team: 'CIN' },
    { id: '3', name: 'Lions, Detroit', position: 'Def', team: 'DET' },
  ] } };
  const std = { adp: { player: [{ id: '2', averagePick: '1.5' }, { id: '1', averagePick: '2.0' }, { id: '3', averagePick: '100' }] } };
  const ppr = { adp: { player: [{ id: '1', averagePick: '1.0' }, { id: '2', averagePick: '2.5' }] } };
  assert.deepEqual(parseMfl(players, [std]).map((p) => p.name), ["Ja'Marr Chase", 'Jahmyr Gibbs', 'Lions, Detroit']);
  const half = parseMfl(players, [std, ppr]);
  assert.equal(half[0].name, 'Jahmyr Gibbs'); // (2.0 + 1.0) / 2 = 1.5 beats (1.5 + 2.5) / 2 = 2.0
  assert.equal(half.find((p) => p.positions[0] === 'DST').team, 'DET');
  assert.throws(() => parseMfl(players, [{ adp: { timestamp: '1' } }]), /no ADP posted/);
});
