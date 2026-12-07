import { Platform } from 'react-native';
import type { Analysis, HistoryPayload } from './types';

// In the browser the app and the server share one address, so a relative URL works.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : 'http://localhost:8787');
const API_TOKEN = process.env.EXPO_PUBLIC_API_TOKEN ?? '';

export class IdentifyError extends Error {}

/** Plain-English reasons, so a failure says what actually went wrong. */
function messageFor(status: number, code?: string, detail?: string): string {
  if (code === 'quota' || status === 429) {
    return "The plant service has hit Google's free usage limit for now. Please try again a little later.";
  }
  if (code === 'key') return "The plant service's Google key was rejected, so it can't look at photos. The app's owner needs to check the key.";
  if (code === 'model') return "The AI model the plant service uses isn't available any more. The app's owner needs to pick a new one.";
  if (status === 401) return "The app isn't allowed to use the plant service (the access token doesn't match).";
  if (status === 413) return 'That photo was too large to send. Try again with a smaller one.';
  if (status === 404) return "The plant service couldn't be found. The app may be out of date; close it and reopen.";
  return `The plant service had a problem (error ${status}${code ? `, ${code}` : ''}).${detail ? `\n\nDetails: ${detail.slice(0, 220)}` : ''}\n\nPlease try again in a moment.`;
}

/**
 * Sends one JPEG (base64) to our backend, which asks a vision model (Gemini) to identify and assess it.
 * Pass history for a re-scan so the assessment is compared with earlier scans.
 */
export async function identifyPlant(
  imageBase64: string,
  history?: HistoryPayload,
  /** The plant the owner says this is. The advice is redone for it. */
  assumePlant?: { commonName: string; scientificName: string },
): Promise<Analysis> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/identify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {}),
      },
      body: JSON.stringify({ image: imageBase64, mediaType: 'image/jpeg', history, assumePlant }),
    });
  } catch {
    throw new IdentifyError("We couldn't reach the plant service. Check your connection and try again.");
  }
  if (!res.ok) {
    const info = await res
      .json()
      .then((b: { code?: string; detail?: string }) => b)
      .catch(() => ({}) as { code?: string; detail?: string });
    throw new IdentifyError(messageFor(res.status, info.code, info.detail));
  }
  return (await res.json()) as Analysis;
}

/**
 * Asks the server for fresh, plant-specific name ideas. Names are a nicety, so any problem simply
 * returns an empty list and the screen falls back to a stock list.
 */
export async function suggestNames(commonName: string, scientificName: string, avoid: string[]): Promise<string[]> {
  try {
    const res = await fetch(`${API_URL}/api/names`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {}),
      },
      body: JSON.stringify({ commonName, scientificName, avoid }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { names?: unknown };
    return Array.isArray(body.names) ? body.names.filter((n): n is string => typeof n === 'string') : [];
  } catch {
    return [];
  }
}
