// Browser version of db.ts: the same functions, stored in IndexedDB instead of SQLite.
// Photographs are kept inside the records as small JPEG data URLs.
import { toDataUrlJpeg } from './image.web';
import type { Analysis, PlantRecord, ScanRecord } from './types';

const DB_NAME = 'brownthumb';

type PlantRow = Omit<PlantRecord, 'id'> & { id?: number };
type ScanRow = { id?: number; plantId: number; photoUri: string; analysis: Analysis; createdAt: number };
type StepRow = { scanId: number; stepIndex: number };

let dbPromise: Promise<IDBDatabase> | null = null;

function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const open = indexedDB.open(DB_NAME, 1);
      open.onupgradeneeded = () => {
        const db = open.result;
        db.createObjectStore('plants', { keyPath: 'id', autoIncrement: true });
        const scans = db.createObjectStore('scans', { keyPath: 'id', autoIncrement: true });
        scans.createIndex('plantId', 'plantId');
        db.createObjectStore('steps', { keyPath: ['scanId', 'stepIndex'] });
      };
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error ?? new Error('Could not open storage.'));
    });
  }
  return dbPromise;
}

const req = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

const done = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });

const toScan = (row: ScanRow, completed: number[]): ScanRecord => ({
  id: row.id!,
  plantId: row.plantId,
  photoUri: row.photoUri,
  analysis: row.analysis,
  completedSteps: completed,
  createdAt: row.createdAt,
});

export async function createPlantWithScan(input: {
  name: string;
  location: string;
  drainage: PlantRecord['drainage'];
  photoUri: string;
  analysis: Analysis;
}): Promise<number> {
  if (!input.analysis.plant) throw new Error('Cannot save a scan with no identified plant.');
  const photoUri = await toDataUrlJpeg(input.photoUri, 1024, 0.8);
  const db = await getDb();
  const now = Date.now();
  const tx = db.transaction(['plants', 'scans'], 'readwrite');
  const plant: PlantRow = {
    name: input.name,
    commonName: input.analysis.plant.commonName,
    scientificName: input.analysis.plant.scientificName,
    location: input.location,
    drainage: input.drainage,
    createdAt: now,
  };
  const plantId = Number(await req(tx.objectStore('plants').add(plant)));
  await req(tx.objectStore('scans').add({ plantId, photoUri, analysis: input.analysis, createdAt: now } satisfies ScanRow));
  await done(tx);
  return plantId;
}

export type PlantSummary = PlantRecord & { latestScan: ScanRecord | null; scanCount: number };

async function scansFor(db: IDBDatabase, plantId: number): Promise<ScanRecord[]> {
  const tx = db.transaction(['scans', 'steps'], 'readonly');
  const rows = (await req(tx.objectStore('scans').index('plantId').getAll(plantId))) as ScanRow[];
  const steps = (await req(tx.objectStore('steps').getAll())) as StepRow[];
  const byScan = new Map<number, number[]>();
  for (const s of steps) byScan.set(s.scanId, [...(byScan.get(s.scanId) ?? []), s.stepIndex]);
  return rows
    .sort((a, b) => b.createdAt - a.createdAt || b.id! - a.id!)
    .map((r) => toScan(r, byScan.get(r.id!) ?? []));
}

export async function listPlants(): Promise<PlantSummary[]> {
  const db = await getDb();
  const plants = (await req(db.transaction('plants').objectStore('plants').getAll())) as PlantRecord[];
  plants.sort((a, b) => b.createdAt - a.createdAt);
  const out: PlantSummary[] = [];
  for (const p of plants) {
    const scans = await scansFor(db, p.id);
    out.push({ ...p, latestScan: scans[0] ?? null, scanCount: scans.length });
  }
  return out;
}

export async function getPlant(id: number): Promise<{ plant: PlantRecord; scans: ScanRecord[] } | null> {
  const db = await getDb();
  const plant = (await req(db.transaction('plants').objectStore('plants').get(id))) as PlantRecord | undefined;
  if (!plant) return null;
  return { plant, scans: await scansFor(db, id) };
}

export async function addScan(input: { plantId: number; photoUri: string; analysis: Analysis }): Promise<number> {
  const photoUri = await toDataUrlJpeg(input.photoUri, 1024, 0.8);
  const db = await getDb();
  const tx = db.transaction('scans', 'readwrite');
  const id = Number(
    await req(tx.objectStore('scans').add({ plantId: input.plantId, photoUri, analysis: input.analysis, createdAt: Date.now() } satisfies ScanRow)),
  );
  await done(tx);
  return id;
}

export async function setStepDone(scanId: number, stepIndex: number, isDone: boolean): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('steps', 'readwrite');
  if (isDone) tx.objectStore('steps').put({ scanId, stepIndex } satisfies StepRow);
  else tx.objectStore('steps').delete([scanId, stepIndex]);
  await done(tx);
}

export async function deletePlant(id: number): Promise<void> {
  const db = await getDb();
  const scans = await scansFor(db, id);
  const tx = db.transaction(['plants', 'scans', 'steps'], 'readwrite');
  tx.objectStore('plants').delete(id);
  for (const s of scans) {
    tx.objectStore('scans').delete(s.id);
    for (const i of s.completedSteps) tx.objectStore('steps').delete([s.id, i]);
  }
  await done(tx);
}
