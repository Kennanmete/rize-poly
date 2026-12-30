// Offline Deterministic 1080p 60 FPS MP4 Renderer for RizePOLY Teaser
// Zero dropped frames, zero lag, GPU-accelerated Chrome CDP + OfflineAudioContext WAV + FFmpeg H.264/AAC!
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WIDTH   = Number(process.argv[2] || 1920);
const HEIGHT  = Number(process.argv[3] || 1080);
const FPS     = Number(process.argv[4] || 60);
const OUT_MP4 = process.argv[5] || path.join(os.homedir(), 'Desktop', `RizePOLY_Teaser_${HEIGHT}p_${FPS}fps.mp4`);
const URL     = 'http://localhost:5299/teaser.html';
const PORT    = 9229;

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error('Chrome/Edge bulunamadi!');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((res, rej) => {
      this.ws.addEventListener('open', res);
      this.ws.addEventListener('error', rej);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, awaitPromise = false) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    }
    return r.result?.value;
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rizepoly-render-'));
  const userDataDir = path.join(tmpDir, 'profile');
  const wavPath = path.join(tmpDir, 'audio.wav');

  console.log(`[1/4] GPU-accelerated headless Chrome baslatiliyor (${WIDTH}x${HEIGHT} @ ${FPS} FPS)...`);
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--use-gl=angle',
    '--use-angle=d3d11',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${WIDTH},${HEIGHT}`,
    URL,
  ], { stdio: 'ignore' });

  let cdp = null;
  try {
    // Wait for CDP endpoint
    let target = null;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
        const list = await res.json();
        target = list.find((t) => t.type === 'page' && t.url.includes('teaser.html')) || list.find((t) => t.type === 'page');
        if (target?.webSocketDebuggerUrl) break;
      } catch {}
      await sleep(250);
    }
    if (!target) throw new Error('Chrome CDP hedefi bulunamadi!');

    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false,
    });

    // Wait for teaser scene + GLBs + logos ready
    console.log('[2/4] 3D sahne, Blender modelleri ve logo PNG yukleniyor...');
    let hazir = false;
    for (let i = 0; i < 120; i++) {
      const st = await cdp.eval('window.__teaserDurum ? window.__teaserDurum() : null');
      if (st?.hazir) { hazir = true; break; }
      await sleep(300);
    }
    if (!hazir) throw new Error('Teaser sahnesi hazir olmadi!');

    // Render offline 48kHz stereo WAV
    console.log('[3/4] 48 kHz Stereo ses miksaji (Su Alti Tulum + Firtina + Koto + Logo) uretiliyor...');
    const wavB64 = await cdp.eval('window.__sesRenderEt()', true);
    fs.writeFileSync(wavPath, Buffer.from(wavB64, 'base64'));
    console.log(`      Ses hazir: ${(fs.statSync(wavPath).size / 1024 / 1024).toFixed(2)} MB WAV`);

    // Prepare deterministic 1080p 60 FPS canvas
    const meta = await cdp.eval(`window.__renderHazirla(${WIDTH}, ${HEIGHT}, ${FPS})`);
    const totalFrames = meta.toplamKare;
    console.log(`[4/4] ${totalFrames} kare (${meta.toplamSure.toFixed(1)} sn @ ${FPS} FPS) -> ${OUT_MP4}`);

    // Start FFmpeg H.264 + AAC pipe (compact ~15-25 MB, universal MP4!)
    const ff = spawn('ffmpeg', [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', '-',
      '-i', wavPath,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-movflags', '+faststart',
      '-shortest',
      OUT_MP4,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });

    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });

    const t0 = Date.now();
    for (let i = 0; i < totalFrames; i++) {
      const dataUrl = await cdp.eval(`window.__renderKare(${i})`);
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const buf = Buffer.from(b64, 'base64');
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i % 180 === 0 || i === totalFrames - 1) {
        const pct = (((i + 1) / totalFrames) * 100).toFixed(1);
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`      Kare ${i + 1}/${totalFrames} (${pct}%) - ${sec}s`);
      }
    }

    ff.stdin.end();
    const code = await new Promise((res) => ff.on('close', res));
    if (code !== 0) {
      throw new Error(`FFmpeg hata kodu ${code}:\n${ffErr.slice(-800)}`);
    }

    const sizeMb = (fs.statSync(OUT_MP4).size / 1024 / 1024).toFixed(2);
    console.log(`\nTAMAM! Dosya: ${OUT_MP4} (${sizeMb} MB, ${WIDTH}x${HEIGHT} @ ${FPS} FPS)`);
  } finally {
    if (cdp) cdp.close();
    try { chrome.kill('SIGKILL'); } catch {}
    await sleep(400);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('RENDER HATASI:', err);
  process.exit(1);
});
