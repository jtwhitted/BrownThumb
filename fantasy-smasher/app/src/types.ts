// The shape of what the server sends back from GET /api/rankings.

export type SportId = 'nfl' | 'nba' | 'mlb' | 'nhl';

export type Spread = 'locked' | 'mixed' | 'wild' | 'solo';

export interface Player {
  id: string;
  name: string;
  team: string;
  pos: string; // the position this player is ranked at
  positions: string[]; // everything he is eligible at
  rank: number; // overall consensus rank
  posRank: number; // rank within `pos`
  mean: number; // average of the source ranks (weighted)
  std: number;
  n: number; // how many sources ranked him
  score: number; // 0-100
  tier: number;
  posTier: number;
  spread: Spread;
  ranks: Record<string, number>; // source id -> that source's overall rank
}

export interface SourceReport {
  id: string;
  name: string;
  ok: boolean;
  error?: string;
  count?: number;
  updated?: string | null;
  note?: string;
  scoringAware?: boolean;
  weight?: number;
}

export interface Rankings {
  sport: SportId;
  scoring: string;
  season: string;
  generatedAt: string;
  positions: string[];
  sources: SourceReport[];
  sourcesOk: number;
  sourcesTotal: number;
  players: Player[];
  cache?: { hit: boolean; ageSec: number; throttled?: boolean; stale?: boolean };
}

export interface DraftState {
  taken: string[]; // player ids someone else drafted
  mine: string[]; // player ids on my team
}
