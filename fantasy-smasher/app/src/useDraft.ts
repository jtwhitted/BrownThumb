import { useCallback, useEffect, useState } from 'react';
import { setAvailability, type Availability } from './board';
import { loadDraft, saveDraft } from './storage';
import type { DraftState, SportId } from './types';

/** Who has been drafted, and who is on my team, remembered per sport and season. */
export function useDraft(sport: SportId, season: string | undefined) {
  const [draft, setDraft] = useState<DraftState>({ taken: [], mine: [] });

  useEffect(() => {
    let alive = true;
    if (!season) return;
    loadDraft(sport, season).then((d) => alive && setDraft(d));
    return () => {
      alive = false;
    };
  }, [sport, season]);

  const mark = useCallback(
    (id: string, to: Availability) => {
      setDraft((prev) => {
        const next = setAvailability(prev, id, to);
        if (season) saveDraft(sport, season, next);
        return next;
      });
    },
    [sport, season],
  );

  const reset = useCallback(() => {
    const empty = { taken: [], mine: [] };
    setDraft(empty);
    if (season) saveDraft(sport, season, empty);
  }, [sport, season]);

  return { draft, mark, reset };
}
