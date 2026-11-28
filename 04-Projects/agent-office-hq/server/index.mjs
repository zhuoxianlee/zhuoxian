// Agent Office HQ — zero-token hook server.
// POST /api/events  ← hook JSON (Claude Code stdin or custom runner), single object or array
// WS   ws://localhost:4310 → { type: 'event', event } broadcasts to every 3D client
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { normalizeEvent } from '../shared/normalize.js';

const PORT = Number(process.env.AGENT_OFFICE_PORT ?? 4310);
const HOST = process.env.AGENT_OFFICE_HOST ?? '127.0.0.1';
const MAX_BODY = 1_000_000;
const RECENT_MAX = 300;
const recent = [];
const startedAt = Date.now();
let received = 0;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function send(res, status, body) {
  res.writeHead(status, { ...cors, ...(body ? { 'Content-Type': 'application/json' } : {}) });
  res.end(body ? JSON.stringify(body) : undefined);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('payload too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const client of wss.clients) if (client.readyState === 1) client.send(data);
}

function ingest(raw) {
  const event = normalizeEvent(raw);
  received++;
  recent.push(event);
  if (recent.length > RECENT_MAX) recent.shift();
  broadcast({ type: 'event', event });
  if (process.env.AGENT_OFFICE_QUIET !== '1') {
    console.log(`[hook] ${event.kind.padEnd(17)} ${event.agentId.padEnd(18)} ${event.detail ?? event.text ?? ''}`);
  }
  return event;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  if (req.method === 'OPTIONS') return send(res, 204);

  if (req.method === 'POST' && url.pathname === '/api/events') {
    try {
      const text = await readBody(req);
      const parsed = text.trim() ? JSON.parse(text) : {};
      const list = Array.isArray(parsed) ? parsed : [parsed];
      list.forEach(ingest);
      // 204 + empty body: curl prints nothing, so hooks add ZERO tokens to the model context.
      return send(res, 204);
    } catch (err) {
      return send(res, 400, { error: String(err.message ?? err) });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/reset') {
    recent.length = 0;
    broadcast({ type: 'reset' });
    return send(res, 204);
  }
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return send(res, 200, { ok: true, uptimeMs: Date.now() - startedAt, clients: wss.clients.size, received });
  }
  if (req.method === 'GET' && url.pathname === '/api/state') {
    return send(res, 200, { recent });
  }
  return send(res, 404, { error: 'not found' });
});

const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'hello', server: 'agent-office-hq', port: PORT, received }));
});

server.on('error', (err) => {
  console.error(`[agent-office] ${err.code === 'EADDRINUSE' ? `port ${PORT} is already in use` : err.message}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`[agent-office] hook server  http://${HOST}:${PORT}/api/events`);
  console.log(`[agent-office] websocket    ws://${HOST}:${PORT}`);
});
