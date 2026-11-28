import * as SQLite from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';
import type { Analysis, PlantRecord, ScanRecord } from './types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('brownthumb.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS plants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          common_name TEXT NOT NULL,
          scientific_name TEXT NOT NULL,
          location TEXT NOT NULL,
          drainage TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS scans (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          plant_id INTEGER NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
          photo_uri TEXT NOT NULL,
          analysis_json TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS scans_by_plant ON scans(plant_id, created_at);
        CREATE TABLE IF NOT EXISTS completed_steps (
          scan_id INTEGER NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
          step_index INTEGER NOT NULL,
          PRIMARY KEY (scan_id, step_index)
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

/** Copies a camera/library photo into the app's permanent document folder. */
export function persistPhoto(sourceUri: string): string {
  const dir = new Directory(Paths.document, 'photos');
  dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `scan-${Date.now()}.jpg`);
  new File(sourceUri).copy(dest);
  return dest.uri;
}

type PlantRow = {
  id: number;
  name: string;
  common_name: string;
  scientific_name: string;
  location: string;
  drainage: PlantRecord['drainage'];
  created_at: number;
};

type ScanRow = {
  id: number;
  plant_id: number;
  photo_uri: string;
  analysis_json: string;
  created_at: number;
};

const toPlant = (r: PlantRow): PlantRecord => ({
  id: r.id,
  name: r.name,
  commonName: r.common_name,
  scientificName: r.scientific_name,
  location: r.location,
  drainage: r.drainage,
  createdAt: r.created_at,
});

const toScan = (r: ScanRow, completedSteps: number[] = []): ScanRecord => ({
  id: r.id,
  plantId: r.plant_id,
  photoUri: r.photo_uri,
  analysis: JSON.parse(r.analysis_json) as Analysis,
  completedSteps,
  createdAt: r.created_at,
});

export async function createPlantWithScan(input: {
  name: string;
  location: string;
  drainage: PlantRecord['drainage'];
  photoUri: string;
  analysis: Analysis;
}): Promise<number> {
  if (!input.analysis.plant) throw new Error('Cannot save a scan with no identified plant.');
  const db = await getDb();
  const now = Date.now();
  const photoUri = persistPhoto(input.photoUri);
  let plantId = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      'INSERT INTO plants (name, common_name, scientific_name, location, drainage, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      input.name,
      input.analysis.plant!.commonName,
      input.analysis.plant!.scientificName,
      input.location,
      input.drainage,
      now,
    );
    plantId = res.lastInsertRowId;
    await db.runAsync(
      'INSERT INTO scans (plant_id, photo_uri, analysis_json, created_at) VALUES (?, ?, ?, ?)',
      plantId,
      photoUri,
      JSON.stringify(input.analysis),
      now,
    );
  });
  return plantId;
}

export type PlantSummary = PlantRecord & { latestScan: ScanRecord | null; scanCount: number };

export async function listPlants(): Promise<PlantSummary[]> {
  const db = await getDb();
  const plants = await db.getAllAsync<PlantRow>('SELECT * FROM plants ORDER BY created_at DESC');
  const out: PlantSummary[] = [];
  for (const p of plants) {
    const latest = await db.getFirstAsync<ScanRow>(
      'SELECT * FROM scans WHERE plant_id = ? ORDER BY created_at DESC LIMIT 1',
      p.id,
    );
    const count = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM scans WHERE plant_id = ?',
      p.id,
    );
    out.push({ ...toPlant(p), latestScan: latest ? toScan(latest) : null, scanCount: count?.n ?? 0 });
  }
  return out;
}

export async function getPlant(id: number): Promise<{ plant: PlantRecord; scans: ScanRecord[] } | null> {
  const db = await getDb();
  const p = await db.getFirstAsync<PlantRow>('SELECT * FROM plants WHERE id = ?', id);
  if (!p) return null;
  const scans = await db.getAllAsync<ScanRow>(
    'SELECT * FROM scans WHERE plant_id = ? ORDER BY created_at DESC, id DESC',
    id,
  );
  const done = await db.getAllAsync<{ scan_id: number; step_index: number }>(
    'SELECT c.scan_id, c.step_index FROM completed_steps c JOIN scans s ON s.id = c.scan_id WHERE s.plant_id = ?',
    id,
  );
  const byScan = new Map<number, number[]>();
  for (const d of done) byScan.set(d.scan_id, [...(byScan.get(d.scan_id) ?? []), d.step_index]);
  return { plant: toPlant(p), scans: scans.map((r) => toScan(r, byScan.get(r.id) ?? [])) };
}

/** Adds a re-scan to an existing plant and returns the new scan's id. */
export async function addScan(input: { plantId: number; photoUri: string; analysis: Analysis }): Promise<number> {
  const db = await getDb();
  const photoUri = persistPhoto(input.photoUri);
  const res = await db.runAsync(
    'INSERT INTO scans (plant_id, photo_uri, analysis_json, created_at) VALUES (?, ?, ?, ?)',
    input.plantId,
    photoUri,
    JSON.stringify(input.analysis),
    Date.now(),
  );
  return res.lastInsertRowId;
}

export async function setStepDone(scanId: number, stepIndex: number, done: boolean): Promise<void> {
  const db = await getDb();
  if (done) {
    await db.runAsync('INSERT OR IGNORE INTO completed_steps (scan_id, step_index) VALUES (?, ?)', scanId, stepIndex);
  } else {
    await db.runAsync('DELETE FROM completed_steps WHERE scan_id = ? AND step_index = ?', scanId, stepIndex);
  }
}

export async function deletePlant(id: number): Promise<void> {
  const db = await getDb();
  const scans = await db.getAllAsync<ScanRow>('SELECT * FROM scans WHERE plant_id = ?', id);
  await db.runAsync('DELETE FROM plants WHERE id = ?', id);
  for (const s of scans) {
    try {
      new File(s.photo_uri).delete();
    } catch {
      // The photo may already be gone; the record is what matters.
    }
  }
}
