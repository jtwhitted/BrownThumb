import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRankings } from './api';
import { loadBaseline, loadCachedRankings, saveBaseline, saveCachedRankings, type Baseline, type Selection } from './storage';
import type { Rankings } from './types';

export interface RankingsState {
  data: Rankings | null;
  baseline: Baseline | null;
  loading: boolean; // first load, nothing to show yet
  refreshing: boolean; // a fetch is under way (maybe with old data on screen)
  error: string | null; // set when the fetch failed
  notice: string | null; // one-line result of the last refresh
  offline: boolean; // what's on screen is saved data
  refresh: () => void;
}

const ranksOf = (r: Rankings) => Object.fromEntries(r.players.map((p) => [p.id, p.rank]));

export function useRankings({ sport, scoring }: Selection): RankingsState {
  const [data, setData] = useState<Rankings | null>(null);
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const current = useRef<Rankings | null>(null);
  const run = useRef(0);

  const load = useCallback(
    async (force: boolean) => {
      const id = ++run.current;
      const sel = { sport, scoring };
      setRefreshing(true);
      setError(null);
      try {
        const fresh = await fetchRankings(sport, scoring, force);
        if (id !== run.current) return;
        const before = current.current;
        // Remember the previous pull's order so movement arrows have something to compare against.
        if (before && before.generatedAt !== fresh.generatedAt) {
          const b = { at: before.generatedAt, ranks: ranksOf(before) };
          setBaseline(b);
          saveBaseline(sel, b);
        }
        current.current = fresh;
        setData(fresh);
        setOffline(false);
        saveCachedRankings(sel, fresh);
        if (force) {
          const c = fresh.cache;
          setNotice(
            c?.throttled
              ? 'You just refreshed. The sources need a minute between pulls.'
              : c?.stale
                ? 'The sources aren’t answering. Showing the last good pull.'
                : `Fresh from ${fresh.sourcesOk} of ${fresh.sourcesTotal} sources.`,
          );
        }
      } catch (e) {
        if (id !== run.current) return;
        setError((e as Error).message);
        setOffline(current.current !== null);
      } finally {
        if (id === run.current) {
          setRefreshing(false);
          setLoading(false);
        }
      }
    },
    [sport, scoring],
  );

  useEffect(() => {
    let alive = true;
    current.current = null;
    setData(null);
    setBaseline(null);
    setNotice(null);
    setLoading(true);
    setError(null);
    setOffline(false);
    (async () => {
      const sel = { sport, scoring };
      const [cached, base] = await Promise.all([loadCachedRankings(sel), loadBaseline(sel)]);
      if (!alive) return;
      if (base) setBaseline(base);
      if (cached) {
        current.current = cached;
        setData(cached);
        setLoading(false);
      }
      load(false);
    })();
    return () => {
      alive = false;
      run.current++;
    };
  }, [sport, scoring, load]);

  const refresh = useCallback(() => {
    setNotice(null);
    load(true);
  }, [load]);

  return { data, baseline, loading, refreshing, error, notice, offline, refresh };
}
