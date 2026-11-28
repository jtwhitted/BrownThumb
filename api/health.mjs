// Vercel function: GET /api/health. Reports whether the server is up and has a key, never the key itself.
import { config } from '../server/lib/analyze.mjs';

export default function handler(_req, res) {
  res.status(200).json({ ok: true, model: config.model, hasKey: config.hasKey });
}
