import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const setPx = (x, y, r, g, b, a = 255) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= size || iy >= size) return;
    const idx = (iy * size + ix) * 4;
    rgba[idx] = r;
    rgba[idx + 1] = g;
    rgba[idx + 2] = b;
    rgba[idx + 3] = a;
  };

  // Fill navy blueprint background (#0B1220)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      setPx(x, y, 11, 18, 32, 255);
    }
  }

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.39;
  const innerR = size * 0.28;
  const strokeW = Math.max(1.5, size * 0.045);

  const drawSegment = (x1, y1, x2, y2, r, g, b, w = strokeW) => {
    const steps = Math.max(8, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const rad = Math.ceil(w / 2);
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (dx * dx + dy * dy <= rad * rad + 0.5) {
            setPx(px + dx, py + dy, r, g, b, 255);
          }
        }
      }
    }
  };

  // Hexagonal gear outline in teal (#1FD1B5)
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i - Math.PI / 2;
    pts.push([cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR]);
  }
  for (let i = 0; i < 6; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % 6];
    drawSegment(p1[0], p1[1], p2[0], p2[1], 31, 209, 181, strokeW);
  }

  // Inner hexagon in light ice (#E8EEF8)
  const ipts = [];
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i - Math.PI / 2;
    ipts.push([cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR]);
  }
  for (let i = 0; i < 6; i++) {
    const p1 = ipts[i];
    const p2 = ipts[(i + 1) % 6];
    drawSegment(p1[0], p1[1], p2[0], p2[1], 232, 238, 248, Math.max(1, strokeW * 0.6));
  }

  // Stylised pulse "E" in amber (#FFB020)
  const left = cx - size * 0.12;
  const right = cx + size * 0.14;
  const top = cy - size * 0.14;
  const bot = cy + size * 0.14;
  drawSegment(left, top, left, bot, 255, 176, 32, strokeW * 1.1);
  drawSegment(left, top, right, top, 255, 176, 32, strokeW * 1.1);
  drawSegment(left, bot, right, bot, 255, 176, 32, strokeW * 1.1);
  drawSegment(left - size * 0.04, cy, cx - size * 0.02, cy - size * 0.07, 255, 176, 32, strokeW);
  drawSegment(cx - size * 0.02, cy - size * 0.07, cx + size * 0.03, cy + size * 0.07, 255, 176, 32, strokeW);
  drawSegment(cx + size * 0.03, cy + size * 0.07, right, cy, 255, 176, 32, strokeW);

  // Encode raw scanlines with filter byte 0
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(publicDir, { recursive: true });
for (const sz of [32, 192, 512]) {
  const out = path.join(publicDir, `icon-${sz}.png`);
  fs.writeFileSync(out, renderIconPng(sz));
  console.log(`Generated ${out}`);
}
