import { SPORTS } from './config.mjs';

const MAP = {
  nfl: { DEF: 'DST', DST: 'DST', 'D/ST': 'DST', PK: 'K' },
  nba: {},
  mlb: { LF: 'OF', CF: 'OF', RF: 'OF', P: 'SP', UT: 'DH', UTIL: 'DH', CI: '1B', MI: '2B' },
  nhl: { LD: 'D', RD: 'D', W: undefined, F: undefined },
};

/** Turns "SP,DH", "RB1", "PG/SG" into canonical positions this sport uses, in order, no repeats. */
export function canonPositions(sport, raw) {
  const valid = new Set(SPORTS[sport].positions);
  const list = Array.isArray(raw) ? raw : String(raw ?? '').split(/[,/ ]+/);
  const out = [];
  for (let p of list) {
    p = String(p).trim().toUpperCase().replace(/\d+$/, '');
    if (!p) continue;
    const mapped = p in MAP[sport] ? MAP[sport][p] : p;
    if (mapped && valid.has(mapped) && !out.includes(mapped)) out.push(mapped);
  }
  return out;
}
