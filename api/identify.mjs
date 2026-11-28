// Vercel function: POST /api/identify
import { handleIdentify } from '../server/lib/handler.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'invalid json' });
    }
  }
  const { status, json } = await handleIdentify({ authorization: req.headers.authorization, body });
  return res.status(status).json(json);
}
