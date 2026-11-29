// Vercel function: GET /api/selftest. Makes one tiny request to Gemini and reports whether it worked.
import { selfTest } from '../server/lib/analyze.mjs';

export default async function handler(req, res) {
  const token = process.env.APP_TOKEN ?? '';
  if (token && req.query?.token !== token) return res.status(401).json({ error: 'unauthorized' });
  return res.status(200).json(await selfTest());
}
