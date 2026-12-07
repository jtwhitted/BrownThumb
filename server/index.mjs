// Local server for development: `npm start`. On Vercel, the functions in api/ are used instead.
import http from 'node:http';
import { config, listUsableModels } from './lib/analyze.mjs';
import { handleIdentify, handleNames } from './lib/handler.mjs';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY_BYTES = 12 * 1024 * 1024;

if (!config.hasKey) {
  console.error('Missing GEMINI_API_KEY. Put it in server/.env (see .env.example) and restart.');
  process.exit(1);
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/api/health')) {
      return send(res, 200, { ok: true, model: config.model });
    }
    const route = req.url === '/identify' || req.url === '/api/identify' ? 'identify' : req.url === '/api/names' ? 'names' : null;
    if (req.method !== 'POST' || !route) {
      return send(res, 404, { error: 'not found' });
    }
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch (e) {
      return send(res, e?.status === 413 ? 413 : 400, { error: e?.status === 413 ? 'too large' : 'invalid json' });
    }
    const handle = route === 'names' ? handleNames : handleIdentify;
    const { status, json } = await handle({ authorization: req.headers.authorization, body });
    return send(res, status, json);
  } catch (err) {
    console.error(err);
    return send(res, 502, { error: 'identification failed', code: 'failed' });
  }
});

server.listen(PORT, () => {
  console.log(`Brown Thumb server listening on :${PORT} (model ${config.model})`);
  listUsableModels()
    .then((ids) => ids.length && console.log(`Models your key can use: ${ids.join(', ')}`))
    .catch((e) => console.log(`(Could not list models: ${e.message})`));
});
