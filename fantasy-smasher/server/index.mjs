// Local server for development: `npm start`. On Vercel, the functions in api/ are used instead.
import http from 'node:http';
import { handleRankings, options } from './lib/handler.mjs';

const PORT = Number(process.env.PORT ?? 8788);

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...headers });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' });
  if (url.pathname === '/api/health') return send(res, 200, { ok: true });
  if (url.pathname === '/api/options') return send(res, 200, options());
  if (url.pathname === '/api/rankings') {
    const { status, headers, json } = await handleRankings(Object.fromEntries(url.searchParams));
    return send(res, status, json, headers);
  }
  return send(res, 404, { error: 'not found' });
});

server.listen(PORT, () => console.log(`Fantasy Smasher server on http://localhost:${PORT}`));
