// Everybody on one campus, on your own computer: node campus/local.mjs [port] [--wifi] [--at=wss://...]
// Serves this folder, the campus server and a chat that forgets everything when you stop it. No packages needed.
// Open the address in two windows and you are two people. --wifi also lets phones on the same wifi in.
// --at uses a campus server somewhere else, for trying the one on Cloudflare with the page still on your computer.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { World, TICK } from './world.mjs';
import { chat } from '../api/_chat.mjs';
import { memory } from '../tests/memory.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  },
  MOST = 4096; // bytes in one message
// a WebSocket without a package: text messages only, which is all we use
function socket(req, s, got, gone) {
  const key = crypto
    .createHash('sha1')
    .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');
  s.setNoDelay(true);
  s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
  const frame = (op, b) => {
    const n = b.length,
      h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10);
    if (n >= 65536) {
      h[0] = 128 | op;
      h[1] = 127;
      h.writeBigUInt64BE(BigInt(n), 2);
    }
    if (!s.destroyed) s.write(Buffer.concat([h, b]));
  };
  let buf = Buffer.alloc(0),
    alive = true;
  const beat = setInterval(() => {
    if (!alive) return s.destroy();
    alive = false;
    frame(9, Buffer.alloc(0));
  }, 15000);
  s.on('data', (d) => {
    alive = true;
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (buf.length >= 2) {
      let n = buf[1] & 127,
        at = 2;
      if (n === 126) {
        if (buf.length < 4) return;
        n = buf.readUInt16BE(2);
        at = 4;
      }
      if (!(buf[1] & 128) || n > MOST) return s.destroy(); // 127 is over the limit as well
      if (buf.length < at + 4 + n) return;
      const m = buf.subarray(at, at + 4),
        b = Buffer.from(buf.subarray(at + 4, at + 4 + n)),
        op = buf[0] & 15;
      buf = buf.subarray(at + 4 + n);
      for (let i = 0; i < n; i++) b[i] ^= m[i & 3];
      if (op === 8) return s.end();
      if (op === 9) frame(10, b);
      if (op === 1) got(b.toString());
    }
  });
  s.on('error', () => s.destroy());
  s.on('close', () => {
    clearInterval(beat);
    gone();
  });
  return { send: (t) => frame(1, Buffer.from(t)), shut: () => s.destroy() };
}
export function start({ port = 0, host = '127.0.0.1', most = 0, at = '/campus' } = {}) {
  const world = new World({ most }),
    ill = { how: '' }, // for the tests: 'refuse', 'silent' or 'mute' plays a broken server
    env = { db: memory(), admin: '', salt: 'local' },
    lines = new Set(),
    // as in worker.mjs: one bad message must not end it for everybody
    safe = (f) => {
      try {
        f();
      } catch (e) {
        console.error(e);
      }
    };
  const server = http.createServer(async (req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    if (name === 'api/chat') {
      let t = '';
      for await (const d of req) if ((t += d).length > 5000) return res.writeHead(413).end();
      const r = await chat(
        {
          method: req.method,
          url: `http://${req.headers.host}/api/chat`,
          headers: new Map(Object.entries(req.headers)),
          text: async () => t,
        },
        env,
        req.socket.remoteAddress,
      );
      return res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
    }
    const file = path.resolve(ROOT, name);
    if (!file.startsWith(ROOT + path.sep) || /(^|[\\/])\./.test(path.relative(ROOT, file))) return res.writeHead(403).end();
    fs.readFile(file, (e, data) => {
      if (e) return res.writeHead(404).end();
      // the page finds its campus server in here; on the public site this is empty until there is one
      if (name === 'index.html') data = data.toString().replace(/<meta\s+name="campus"[^>]*>/, `<meta name="campus" content="${at}" />`);
      res
        .writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' })
        .end(data);
    });
  });
  server.on('upgrade', (req, s) => {
    // only our own page may connect
    let from = '';
    try {
      from = new URL(req.headers.origin).host;
    } catch {}
    if (req.url !== '/campus' || from !== req.headers.host || !req.headers['sec-websocket-key'] || ill.how === 'refuse') return s.destroy();
    if (ill.how === 'silent') return void s.on('error', () => {}); // takes the call and never answers
    let p;
    const w = socket(
      req,
      s,
      (m) => ill.how !== 'mute' && safe(() => world.hear(p, m)),
      () => {
        lines.delete(w);
        world.leave(p);
      },
    );
    lines.add(w);
    p = world.join(w.send, req.socket.remoteAddress);
    p.shut = w.shut;
  });
  const beat = setInterval(() => safe(() => world.tick()), TICK);
  return new Promise((r, no) => {
    server.on('error', no);
    server.listen(port, host, () =>
      r({
        world,
        ill,
        url: `http://localhost:${server.address().port}/`,
        port: server.address().port,
        cut: () => [...lines].forEach((w) => w.shut()), // for the tests: every line drops
        close() {
          clearInterval(beat);
          for (const w of lines) w.shut();
          server.close();
        },
      }),
    );
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wifi = process.argv.includes('--wifi'),
    at = process.argv.find((a) => a.startsWith('--at='))?.slice(5),
    s = await start({
      port: +process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 8780,
      host: wifi ? '0.0.0.0' : '127.0.0.1',
      ...(at && { at }),
    });
  console.log(`The campus is open: ${s.url}`);
  if (wifi)
    for (const a of Object.values(os.networkInterfaces()).flat())
      if (a.family === 'IPv4' && !a.internal) console.log(`On a phone on the same wifi: http://${a.address}:${s.port}/`);
}
