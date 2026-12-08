// Striker Cup — entry program (Node 22, no dependencies).
// Renders the 4 screenshots from the game's own drawing code (game/soccer.mjs)
// through a small software canvas, then writes dossier.json with the kit SDK.
// Fully deterministic: same bytes on every run. No network, no Date, no random
// outside the seeded scenes.
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shotScene, drawMatch } from './game/soccer.mjs';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const W = 1280;
const H = 480;

// ---------------------------------------------------------------- color
type RGBA = [number, number, number, number];
function parseColor(s: string): RGBA {
  const str = s.trim().toLowerCase();
  if (str.startsWith('#')) {
    const hex = str.slice(1);
    if (hex.length === 3) {
      return [parseInt(hex[0] + hex[0], 16), parseInt(hex[1] + hex[1], 16), parseInt(hex[2] + hex[2], 16), 1];
    }
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 1];
  }
  const m = /^rgba?\(([^)]+)\)$/.exec(str);
  if (m) {
    const parts = m[1].split(',').map((p) => parseFloat(p.trim()));
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0, parts.length > 3 ? parts[3]! : 1];
  }
  return [0, 0, 0, 1];
}

// ---------------------------------------------------------------- CRC32 (PNG chunks)
const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function encodePng(rgb: Uint8Array, w: number, h: number): Uint8Array {
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  const raw = new Uint8Array(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (1 + w * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

// ---------------------------------------------------------------- software canvas
// Implements the small ctx interface game/soccer.mjs draws with.
class Raster {
  w: number;
  h: number;
  buf: Uint8Array;
  fillStyle: string = '#000000';
  strokeStyle: string = '#000000';
  lineWidth: number = 1;
  globalAlpha: number = 1;
  private path: { x: number; y: number }[][] = [];
  private cur: { x: number; y: number }[] | null = null;
  private a = 1; private b = 0; private c = 0; private d = 1; private e = 0; private f = 0;
  private stack: number[][] = [];

  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    this.buf = new Uint8Array(w * h * 3);
  }

  save(): void { this.stack.push([this.a, this.b, this.c, this.d, this.e, this.f]); }
  restore(): void {
    const t = this.stack.pop();
    if (t) [this.a, this.b, this.c, this.d, this.e, this.f] = t as [number, number, number, number, number, number];
  }
  translate(x: number, y: number): void { this.e += x * this.a + y * this.c; this.f += x * this.b + y * this.d; }
  scale(x: number, y: number): void { this.a *= x; this.b *= x; this.c *= y; this.d *= y; }
  private tx(x: number, y: number): [number, number] {
    return [x * this.a + y * this.c + this.e, x * this.b + y * this.d + this.f];
  }

  private blend(x: number, y: number, col: RGBA): void {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const alpha = col[3] * this.globalAlpha;
    if (alpha <= 0) return;
    const off = (iy * this.w + ix) * 3;
    if (alpha >= 1) {
      this.buf[off] = col[0]; this.buf[off + 1] = col[1]; this.buf[off + 2] = col[2];
    } else {
      this.buf[off] = Math.round(col[0] * alpha + this.buf[off]! * (1 - alpha));
      this.buf[off + 1] = Math.round(col[1] * alpha + this.buf[off + 1]! * (1 - alpha));
      this.buf[off + 2] = Math.round(col[2] * alpha + this.buf[off + 2]! * (1 - alpha));
    }
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    const col = parseColor(this.fillStyle);
    let [x0, y0] = this.tx(x, y);
    let [x1, y1] = this.tx(x + w, y + h);
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (y1 < y0) [y0, y1] = [y1, y0];
    const ix0 = Math.max(0, Math.floor(x0)), iy0 = Math.max(0, Math.floor(y0));
    const ix1 = Math.min(this.w, Math.ceil(x1)), iy1 = Math.min(this.h, Math.ceil(y1));
    for (let yy = iy0; yy < iy1; yy++) {
      for (let xx = ix0; xx < ix1; xx++) this.blend(xx, yy, col);
    }
  }

  beginPath(): void { this.path = []; this.cur = null; }
  moveTo(x: number, y: number): void {
    const [tx, ty] = this.tx(x, y);
    this.cur = [{ x: tx, y: ty }];
    this.path.push(this.cur);
  }
  lineTo(x: number, y: number): void {
    const [tx, ty] = this.tx(x, y);
    if (!this.cur) { this.moveTo(x, y); return; }
    this.cur.push({ x: tx, y: ty });
  }
  closePath(): void {
    if (this.cur && this.cur.length > 1) this.cur.push({ ...this.cur[0]! });
  }
  arc(x: number, y: number, r: number, a0: number, a1: number): void {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.max(6, r) / 2));
    const scale = Math.abs(this.a);
    for (let i = 0; i <= steps; i++) {
      const t = a0 + ((a1 - a0) * i) / steps;
      const px = x + Math.cos(t) * r, py = y + Math.sin(t) * r;
      if (i === 0) {
        // Continue the current subpath when stroking an arc after moveTo.
        if (this.cur && this.cur.length === 1) this.lineTo(px, py);
        else if (!this.cur) this.moveTo(px, py);
        else this.lineTo(px, py);
      } else {
        this.lineTo(px, py);
      }
    }
    void scale;
  }
  stroke(): void {
    const col = parseColor(this.strokeStyle);
    const half = Math.max(0.5, this.lineWidth / 2);
    for (const sub of this.path) {
      for (let i = 0; i + 1 < sub.length; i++) {
        const p0 = sub[i]!, p1 = sub[i + 1]!;
        const dx = p1.x - p0.x, dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(len));
        for (let s = 0; s <= steps; s++) {
          const cx = p0.x + (dx * s) / steps, cy = p0.y + (dy * s) / steps;
          // Stamp a disc of radius half.
          const r = Math.ceil(half);
          for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) {
            for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
              if (Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy) <= half + 0.4) this.blend(xx, yy, col);
            }
          }
        }
      }
    }
  }
  fill(): void {
    const col = parseColor(this.fillStyle);
    for (const sub of this.path) {
      if (sub.length < 3) continue;
      let minY = Infinity, maxY = -Infinity;
      for (const p of sub) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const xs: number[] = [];
        for (let i = 0; i + 1 < sub.length; i++) {
          const p0 = sub[i]!, p1 = sub[i + 1]!;
          if ((p0.y <= y && p1.y > y) || (p1.y <= y && p0.y > y)) {
            xs.push(p0.x + ((y - p0.y) * (p1.x - p0.x)) / (p1.y - p0.y));
          }
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          for (let x = Math.ceil(xs[k]!); x <= Math.floor(xs[k + 1]!); x++) this.blend(x, y, col);
        }
      }
    }
  }
}

// ---------------------------------------------------------------- main
const SHOTS: { n: number; name: string }[] = [
  { n: 1, name: '01-cover-kickoff.png' },
  { n: 2, name: '02-attack-on-goal.png' },
  { n: 3, name: '03-penalty-shootout.png' },
  { n: 4, name: '04-full-time.png' },
];

// The grader runs this program as `node /bot/main.ts` with cwd /, on a
// read-only /bot, as user 65534, with MAKEFUN_OUTPUT_DIR=/output: every file
// the entry hands in must be written under that directory (or under ROOT
// when the variable is unset, e.g. a local run regenerating the committed
// screenshots and dossier.json). Writing to ROOT in the grader fails with
// EACCES and the run exits 1, so nothing is ever written to ROOT here when
// an output directory is given.
const OUT = process.env.MAKEFUN_OUTPUT_DIR || ROOT;
if (OUT !== ROOT) {
  cpSync(join(ROOT, 'game'), join(OUT, 'game'), { recursive: true });
}

mkdirSync(join(OUT, 'screenshots'), { recursive: true });
for (const shot of SHOTS) {
  const { match, view } = shotScene(shot.n);
  const raster = new Raster(W, H);
  drawMatch(raster as unknown as CanvasRenderingContext2D, match, W, H, view);
  const png = encodePng(raster.buf, W, H);
  const outPath = join(OUT, 'screenshots', shot.name);
  writeFileSync(outPath, png);
  const hash = createHash('sha256').update(png).digest('hex');
  console.log(`${shot.name}: ${png.length} bytes sha256=${hash.slice(0, 16)}`);
}

const dossier = buildDossier(OUT, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(OUT, 'dossier.json'), dossier);
console.log(`dossier.json: ${dossier.length} bytes sha256=${createHash('sha256').update(dossier).digest('hex').slice(0, 16)}`);
console.log(`game files present: ${existsSync(join(OUT, 'game', 'index.html'))}`);
