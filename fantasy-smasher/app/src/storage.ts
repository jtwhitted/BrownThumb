import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DraftState, Rankings, SportId } from './types';

async function read<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function write(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: the app still works, it just won't remember
  }
}

export interface Selection {
  sport: SportId;
  scoring: string;
}

export const loadSelection = () => read<Selection>('fs:selection');
export const saveSelection = (s: Selection) => write('fs:selection', s);

export const loadCachedRankings = (s: Selection) => read<Rankings>(`fs:rankings:${s.sport}:${s.scoring}`);
export const saveCachedRankings = (s: Selection, r: Rankings) => write(`fs:rankings:${s.sport}:${s.scoring}`, r);

/** Ranks from the pull before the latest one, so the board can show who moved. */
export interface Baseline {
  at: string;
  ranks: Record<string, number>;
}
export const loadBaseline = (s: Selection) => read<Baseline>(`fs:baseline:${s.sport}:${s.scoring}`);
export const saveBaseline = (s: Selection, b: Baseline) => write(`fs:baseline:${s.sport}:${s.scoring}`, b);

const draftKey = (sport: SportId, season: string) => `fs:draft:${sport}:${season}`;
export const loadDraft = async (sport: SportId, season: string): Promise<DraftState> =>
  (await read<DraftState>(draftKey(sport, season))) ?? { taken: [], mine: [] };
export const saveDraft = (sport: SportId, season: string, d: DraftState) => write(draftKey(sport, season), d);
