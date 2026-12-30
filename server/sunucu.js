// İnternete açık sunucu: /ws yolunda oda mesajları, diğer yollarda dist/

import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { odaYoneticisi } from './oda.js';

const SIKISIR = new Set(['.glb', '.gltf', '.js', '.css', '.html', '.json', '.svg', '.wasm']);
const gzipAsync = promisify(gzip);
const gzOnbellek = new Map(); // tam -> { etag, soz: Promise<Buffer> }

function gzipGetir(tam, etag) {
  const kayit = gzOnbellek.get(tam);
  if (kayit?.etag === etag) return kayit.soz;
  const soz = readFile(tam).then((veri) => gzipAsync(veri, { level: 5 }));
  soz.catch(() => { if (gzOnbellek.get(tam)?.soz === soz) gzOnbellek.delete(tam); });
  gzOnbellek.set(tam, { etag, soz });
  return soz;
}

const EN_FAZLA_BAYT = 4096;
const EN_FAZLA_MESAJ = 50; // bir saniyede
const PING_MS = 30000;
const DIST = fileURLToPath(new URL('../dist', import.meta.url));

const TURLER = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

// Oda süreleri: hata süreci düşürmesin, bekleyen süre kapanışı engellemesin
const zaman = {
  setTimeout: (fn, ms) => setTimeout(() => {
    try { fn(); } catch (e) { console.error(e); }
  }, ms).unref(),
  clearTimeout,
  Date,
};

// İstek yolunun kök içindeki karşılığı; dışarı çıkıyorsa ya da bozuksa null
function dosyaYolu(kok, url) {
  let yol;
  try { yol = decodeURIComponent(url.split('?')[0]); } catch { return null; }
  if (yol.includes('\0')) return null;
  const tam = resolve(join(kok, yol.endsWith('/') ? `${yol}index.html` : yol));
  return tam.startsWith(kok + sep) ? tam : null;
}

// If-None-Match listesinde dosyanın etiketi (ya da '*') var mı; zayıf karşılaştırma
function degismemis(baslik, etag) {
  const yalin = (e) => e.trim().replace(/^W\//, '');
  return !!baslik && baslik.split(',').some((e) => e.trim() === '*' || yalin(e) === yalin(etag));
}

async function dosyaSun(kok, istek, yanit) {
  if (istek.method !== 'GET' && istek.method !== 'HEAD') return yanit.writeHead(405, { allow: 'GET, HEAD' }).end();
  const tam = dosyaYolu(kok, istek.url);
  const bilgi = tam && await stat(tam).catch(() => null);
  if (!bilgi?.isFile()) return yanit.writeHead(404).end();
  // Vite assets/ adlarına içerik özeti koyar; diğerleri her seferinde sorulur
  const onbellek = {
    etag: `W/"${bilgi.size.toString(16)}-${Math.trunc(bilgi.mtimeMs).toString(16)}"`,
    'cache-control': tam.startsWith(join(kok, 'assets') + sep) ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  if (degismemis(istek.headers['if-none-match'], onbellek.etag)) return yanit.writeHead(304, onbellek).end();
  const uzanti = extname(tam).toLowerCase();
  const gzipOlsun = istek.method === 'GET'
    && bilgi.size > 1024
    && SIKISIR.has(uzanti)
    && /\bgzip\b/i.test(istek.headers['accept-encoding'] ?? '');
  const basliklar = {
    ...onbellek,
    'content-type': TURLER[uzanti] ?? 'application/octet-stream',
    'x-content-type-options': 'nosniff',
  };
  if (gzipOlsun) {
    const gz = await gzipGetir(tam, onbellek.etag);
    basliklar['content-encoding'] = 'gzip';
    basliklar['content-length'] = gz.length;
    basliklar.vary = 'Accept-Encoding';
    yanit.writeHead(200, basliklar);
    return yanit.end(gz);
  }
  basliklar['content-length'] = bilgi.size;
  yanit.writeHead(200, basliklar);
  if (istek.method === 'HEAD') return yanit.end();
  pipeline(createReadStream(tam), yanit, () => {}); // hata iki akışı da kapatır
}

function soketiBagla(yonetici, ws) {
  const baglanti = yonetici.baglan(
    (mesaj) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(mesaj)); },
    () => ws.close(),
  );
  const anlar = []; // son bir saniyedeki mesajlar
  let kesildi = false;
  const koptu = () => {
    try { baglanti.koptu(); } catch (e) { console.error(e); }
  };
  // Ping çerçeveleri de sayılır
  const sinirAsildi = () => {
    if (kesildi) return true;
    const simdi = performance.now();
    anlar.push(simdi);
    while (simdi - anlar[0] >= 1000) anlar.shift();
    if (anlar.length <= EN_FAZLA_MESAJ) return false;
    kesildi = true;
    ws.close(1008, 'Çok fazla mesaj');
    koptu();
    return true;
  };

  ws.canli = true;
  ws.on('pong', () => { ws.canli = true; });
  ws.on('ping', sinirAsildi);
  ws.on('message', (veri) => {
    if (sinirAsildi()) return;
    try {
      let mesaj = null;
      try { mesaj = JSON.parse(veri.toString()); } catch { /* oda 'Geçersiz istek' der */ }
      baglanti.mesaj(mesaj);
    } catch (e) {
      console.error(e);
    }
  });
  ws.on('error', () => {}); // ws bağlantıyı kendisi kapatır
  ws.on('close', koptu);
}

// 'dist' ve 'pingMs' yalnız testler içindir
export async function baslat({ port = process.env.PORT ?? 5299, dist = DIST, pingMs = PING_MS } = {}) {
  const kok = resolve(dist);
  const yonetici = odaYoneticisi({ zaman });
  const sunucu = createServer((istek, yanit) => {
    dosyaSun(kok, istek, yanit).catch((e) => {
      console.error(e);
      yanit.destroy();
    });
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: EN_FAZLA_BAYT });

  sunucu.on('upgrade', (istek, soket, bas) => {
    soket.on('error', () => soket.destroy());
    if (istek.url.split('?')[0] !== '/ws') return soket.destroy();
    wss.handleUpgrade(istek, soket, bas, (ws) => soketiBagla(yonetici, ws));
  });

  await new Promise((tamam, olmadi) => {
    sunucu.once('error', olmadi);
    sunucu.listen(Number(port), () => {
      sunucu.off('error', olmadi);
      tamam();
    });
  });
  sunucu.on('error', (e) => console.error(e));

  // Pong dönmeyen bağlantı ölüdür; kapanınca koptu() çağrılır
  const yoklama = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.canli) ws.terminate();
      else {
        ws.canli = false;
        ws.ping();
      }
    }
  }, pingMs);

  return {
    port: sunucu.address().port,
    kapat() {
      clearInterval(yoklama);
      for (const ws of wss.clients) ws.terminate();
      sunucu.closeAllConnections();
      return new Promise((tamam) => sunucu.close(() => tamam()));
    },
  };
}

if (import.meta.main) {
  const { port } = await baslat();
  console.log(`Sunucu hazır: http://localhost:${port}`);
}
