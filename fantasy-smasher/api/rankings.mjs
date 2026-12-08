// Vercel function: GET /api/rankings?sport=nfl&scoring=ppr[&refresh=1]
import { handleRankings } from '../server/lib/handler.mjs';

export default async function handler(req, res) {
  res.setHeader('access-control-allow-origin', '*');
  const { status, headers, json } = await handleRankings(req.query ?? {});
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.status(status).json(json);
}
