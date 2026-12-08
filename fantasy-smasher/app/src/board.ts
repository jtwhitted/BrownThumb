// Pure logic behind the rankings board: filtering, tier headers, movement and per-source insights.
import type { DraftState, Player, SourceReport } from './types.ts';

export type Availability = 'open' | 'taken' | 'mine';
export type Only = 'all' | 'debates' | 'mine';

export interface Filters {
  tab: string; // 'ALL' or a position
  query: string;
  hideTaken: boolean;
  only: Only;
}

export type Row =
  | { kind: 'tier'; key: string; tier: number; count: number }
  | { kind: 'player'; key: string; player: Player };

export const availability = (draft: DraftState, id: string): Availability =>
  draft.mine.includes(id) ? 'mine' : draft.taken.includes(id) ? 'taken' : 'open';

export function setAvailability(draft: DraftState, id: string, to: Availability): DraftState {
  const taken = draft.taken.filter((x) => x !== id);
  const mine = draft.mine.filter((x) => x !== id);
  if (to === 'taken') taken.push(id);
  if (to === 'mine') mine.push(id);
  return { taken, mine };
}

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterPlayers(players: Player[], draft: DraftState, f: Filters): Player[] {
  const q = fold(f.query.trim());
  return players.filter((p) => {
    if (f.tab !== 'ALL' && p.pos !== f.tab) return false;
    const a = availability(draft, p.id);
    if (f.only === 'mine') return a === 'mine' && matches(p, q);
    if (f.hideTaken && a === 'taken') return false;
    if (f.only === 'debates' && p.spread !== 'wild') return false;
    return matches(p, q);
  });
}

const matches = (p: Player, q: string) =>
  !q || fold(p.name).includes(q) || p.team.toLowerCase() === q || fold(p.pos) === q;

/** Interleaves a header before each tier, numbered the way the current tab numbers them. */
export function buildRows(players: Player[], tab: string, withTiers = true): Row[] {
  const rows: Row[] = [];
  if (!withTiers) return players.map((player) => ({ kind: 'player', key: player.id, player }));
  const tierOf = (p: Player) => (tab === 'ALL' ? p.tier : p.posTier);
  let i = 0;
  while (i < players.length) {
    const tier = tierOf(players[i]);
    let j = i;
    while (j < players.length && tierOf(players[j]) === tier) j++;
    rows.push({ kind: 'tier', key: `tier-${tab}-${tier}`, tier, count: j - i });
    for (let k = i; k < j; k++) rows.push({ kind: 'player', key: players[k].id, player: players[k] });
    i = j;
  }
  return rows;
}

/** Positive when a player moved up the board since the baseline (e.g. 12th -> 9th is +3). */
export function movementOf(baseline: Record<string, number> | undefined, p: Player): number {
  if (!baseline) return 0;
  const before = baseline[p.id];
  return before === undefined ? 0 : before - p.rank;
}

export interface SourceView {
  id: string;
  name: string;
  rank: number;
  delta: number; // positive: this source likes him better (ranks him higher) than the consensus
}

export interface Insights {
  views: SourceView[]; // best opinion first
  highest?: SourceView;
  lowest?: SourceView;
  gap: number; // spots between the highest and lowest opinion
}

export function insights(p: Player, sources: SourceReport[]): Insights {
  const names = new Map(sources.map((s) => [s.id, s.name]));
  const views = Object.entries(p.ranks)
    .map(([id, rank]) => ({ id, name: names.get(id) ?? id, rank, delta: Math.round((p.mean - rank) * 10) / 10 }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  const highest = views[0];
  const lowest = views[views.length - 1];
  return { views, highest, lowest, gap: highest && lowest ? lowest.rank - highest.rank : 0 };
}

export function countByPosition(players: Player[], positions: string[]): Record<string, number> {
  const out: Record<string, number> = { ALL: players.length };
  for (const pos of positions) out[pos] = 0;
  for (const p of players) out[p.pos] = (out[p.pos] ?? 0) + 1;
  return out;
}

/** My drafted players grouped by position, in the sport's usual position order. */
export function mySquad(players: Player[], draft: DraftState, positions: string[]) {
  const mine = players.filter((p) => draft.mine.includes(p.id));
  return positions
    .map((pos) => ({ pos, players: mine.filter((p) => p.pos === pos) }))
    .filter((g) => g.players.length > 0);
}

export function timeAgo(iso: string, now = Date.now()): string {
  const sec = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const d = Math.round(hr / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

/** One line on how the sources see a player, for the detail sheet. */
export function headline(p: Player, ins: Insights): string {
  if (p.n < 2 || !ins.highest || !ins.lowest) return 'Only one source ranks this player.';
  if (ins.gap <= 2) return `Every source puts him at ${ins.highest.rank}${ins.gap ? `–${ins.lowest.rank}` : ''}. Nobody is arguing.`;
  return `${ins.highest.name} is highest at #${ins.highest.rank}; ${ins.lowest.name} is lowest at #${ins.lowest.rank}.`;
}
