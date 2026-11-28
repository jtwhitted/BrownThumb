import { getPlant } from './db';
import { toBase64Jpeg } from './image';
import type { HistoryPayload, ScanRecord } from './types';

/** Health status as a number, for charting: higher is better. */
export const STATUS_LEVEL = { unhealthy: 1, needs_attention: 2, healthy: 3 } as const;

export function describeScan(scan: ScanRecord) {
  const h = scan.analysis.health;
  return {
    status: h?.status ?? 'needs_attention',
    headline: h?.headline ?? '',
    summary: h?.summary ?? '',
    observations: (h?.observations ?? []).map((o) => o.title),
    plan: (h?.plan ?? []).map((p, i) => ({ when: p.when, title: p.title, done: scan.completedSteps.includes(i) })),
  };
}

/**
 * Builds what the vision model needs to compare a new photo with the past: a text record of every
 * earlier scan (oldest first) plus small versions of the two most recent photographs.
 */
export async function buildHistory(plantId: number): Promise<HistoryPayload | undefined> {
  const data = await getPlant(plantId);
  if (!data || data.scans.length === 0) return undefined;

  const oldestFirst = [...data.scans].reverse().slice(-8);
  const withImages = new Set(oldestFirst.slice(-2).map((s) => s.id));

  const scans = await Promise.all(
    oldestFirst.map(async (scan) => {
      let image: string | undefined;
      if (withImages.has(scan.id)) {
        try {
          image = await toBase64Jpeg(scan.photoUri, 768, 0.7);
        } catch {
          image = undefined; // A missing photo should not block the re-scan.
        }
      }
      return { takenAt: scan.createdAt, ...describeScan(scan), image };
    }),
  );
  return { plantName: data.plant.name, scans };
}
