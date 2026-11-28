import { Platform } from 'react-native';
import type { Analysis, HistoryPayload } from './types';

// In the browser the app and the server share one address, so a relative URL works.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : 'http://localhost:8787');
const API_TOKEN = process.env.EXPO_PUBLIC_API_TOKEN ?? '';

export class IdentifyError extends Error {}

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
  if (res.status === 429) {
    throw new IdentifyError("We've hit the free daily limit for plant scans. Please try again a little later.");
  }
  if (!res.ok) {
    throw new IdentifyError('The plant service had a problem. Please try again in a moment.');
  }
  return (await res.json()) as Analysis;
}
