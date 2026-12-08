import type { Rankings, SportId } from './types';

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message: string, readonly kind: 'offline' | 'server' | 'config' = 'server') {
    super(message);
  }
}

export async function fetchRankings(sport: SportId, scoring: string, refresh: boolean): Promise<Rankings> {
  // A phone can't reach "/api" on its own; it needs the server's address.
  if (!BASE && typeof document === 'undefined') {
    throw new ApiError('The app doesn’t know where the server lives. Set EXPO_PUBLIC_API_URL (see the README).', 'config');
  }
  const url = `${BASE}/api/rankings?sport=${sport}&scoring=${scoring}${refresh ? '&refresh=1' : ''}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 70_000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) {
      let msg = 'The rankings server had a hiccup. Try again in a moment.';
      try {
        const body = await res.json();
        if (res.status === 400 && body?.error) msg = body.error;
      } catch {
        // keep the generic message
      }
      throw new ApiError(msg, 'server');
    }
    return (await res.json()) as Rankings;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if ((e as Error)?.name === 'AbortError') throw new ApiError('The sources took too long to answer.', 'offline');
    throw new ApiError('Couldn’t reach the rankings server. Check your connection.', 'offline');
  } finally {
    clearTimeout(timer);
  }
}
