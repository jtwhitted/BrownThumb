// What the app offers. Keep in step with server/lib/config.mjs.
import type { SportId } from './types';

export interface ScoringOption {
  id: string;
  label: string;
  blurb: string;
}

export interface SportOption {
  id: SportId;
  name: string; // what people call the game
  league: string;
  tagline: string;
  positions: string[];
  scorings: ScoringOption[];
}

export const SPORTS: SportOption[] = [
  {
    id: 'nfl',
    name: 'Football',
    league: 'NFL',
    tagline: 'Gridiron glory',
    positions: ['QB', 'RB', 'WR', 'TE', 'K', 'DST'],
    scorings: [
      { id: 'standard', label: 'Standard', blurb: 'No points for catches' },
      { id: 'half', label: 'Half PPR', blurb: 'Half a point per catch' },
      { id: 'ppr', label: 'PPR', blurb: 'A point for every catch' },
    ],
  },
  {
    id: 'nba',
    name: 'Basketball',
    league: 'NBA',
    tagline: 'Hardwood heroes',
    positions: ['PG', 'SG', 'SF', 'PF', 'C'],
    scorings: [
      { id: 'categories', label: 'Categories', blurb: '9-cat, win each stat' },
      { id: 'points', label: 'Points', blurb: 'Every stat has a point value' },
    ],
  },
  {
    id: 'mlb',
    name: 'Baseball',
    league: 'MLB',
    tagline: 'Diamond dynasties',
    positions: ['C', '1B', '2B', '3B', 'SS', 'OF', 'DH', 'SP', 'RP'],
    scorings: [
      { id: 'categories', label: 'Roto / Categories', blurb: 'Stat categories decide it' },
      { id: 'points', label: 'Points', blurb: 'Every stat has a point value' },
    ],
  },
  {
    id: 'nhl',
    name: 'Hockey',
    league: 'NHL',
    tagline: 'Ice-cold value',
    positions: ['C', 'LW', 'RW', 'D', 'G'],
    scorings: [
      { id: 'categories', label: 'Categories', blurb: 'Stat categories decide it' },
      { id: 'points', label: 'Points', blurb: 'Every stat has a point value' },
    ],
  },
];

export const sportById = (id: SportId) => SPORTS.find((s) => s.id === id)!;
export const scoringLabel = (sport: SportId, scoring: string) =>
  sportById(sport).scorings.find((s) => s.id === scoring)?.label ?? scoring;
