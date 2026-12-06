// Vercel function: GET /api/selftest
//   /api/selftest            tiny text check
//   /api/selftest?image=1    runs the real photo path and times it
//   /api/selftest?models=1   times a photo request on every Flash model your key can use
import { benchmarkModels, selfTest } from '../server/lib/analyze.mjs';

export default async function handler(req, res) {
  const token = process.env.APP_TOKEN ?? '';
  if (token && req.query?.token !== token) return res.status(401).json({ error: 'unauthorized' });
  if (req.query?.models === '1') return res.status(200).json(await benchmarkModels());
  return res.status(200).json(await selfTest({ withImage: req.query?.image === '1' }));
}
