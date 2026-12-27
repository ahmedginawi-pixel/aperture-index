import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const OUT_DIR = join(process.cwd(), 'public', 'icons');
mkdirSync(OUT_DIR, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRGBPNG(width, height, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderApertureIcon(size, maskable = false) {
  const rgb = Buffer.alloc(size * size * 3);
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.72 : 0.84;

  const rOuter = (size / 2) * scale * 0.88;
  const rRing = (size / 2) * scale * 0.74;
  const rInner = (size / 2) * scale * 0.30;
  const rDot = (size / 2) * scale * 0.14;

  const wOuter = Math.max(1.2, size * 0.018) / 2;
  const wRing = Math.max(1.8, size * 0.032) / 2;
  const wBlade = Math.max(1.5, size * 0.026) / 2;
  const wTick = Math.max(1.0, size * 0.012) / 2;
  const tickLen = size * 0.035 * scale;

  const blades = [];
  for (let i = 0; i < 6; i++) {
    const a = ((i * 60 - 15) * Math.PI) / 180;
    const x1 = cx + rInner * Math.cos(a);
    const y1 = cy + rInner * Math.sin(a);
    const tx = -Math.sin(a);
    const ty = Math.cos(a);
    const t = Math.sqrt(Math.max(0, rRing * rRing - rInner * rInner));
    blades.push([x1, y1, x1 + t * tx, y1 + t * ty]);
  }

  const ticks = [0, 90, 180, 270].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return [
      cx + (rOuter - tickLen * 0.3) * Math.cos(rad),
      cy + (rOuter - tickLen * 0.3) * Math.sin(rad),
      cx + (rOuter + tickLen * 0.7) * Math.cos(rad),
      cy + (rOuter + tickLen * 0.7) * Math.sin(rad),
    ];
  });

  const blend = (bg, fg, alpha) => {
    const a = Math.max(0, Math.min(1, alpha));
    return [
      bg[0] * (1 - a) + fg[0] * a,
      bg[1] * (1 - a) + fg[1] * a,
      bg[2] * (1 - a) + fg[2] * a,
    ];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dist = Math.hypot(px - cx, py - cy);
      let col = [19, 22, 26]; // #13161A

      // Outer metallic ring
      const dOuter = Math.abs(dist - rOuter) - wOuter;
      if (dOuter < 1) col = blend(col, [52, 60, 70], 0.5 - dOuter);

      // Rangefinder ticks
      for (const [x1, y1, x2, y2] of ticks) {
        const dt = distToSegment(px, py, x1, y1, x2, y2) - wTick;
        if (dt < 1) col = blend(col, [152, 163, 176], 0.5 - dt);
      }

      // Aperture blades (clipped inside rRing)
      if (dist <= rRing + wRing) {
        for (const [x1, y1, x2, y2] of blades) {
          const db = distToSegment(px, py, x1, y1, x2, y2) - wBlade;
          if (db < 1) col = blend(col, [238, 241, 245], 0.5 - db);
        }
      }

      // Main silver precision ring
      const dRing = Math.abs(dist - rRing) - wRing;
      if (dRing < 1) col = blend(col, [238, 241, 245], 0.5 - dRing);

      // Emerald aperture dot
      const dDot = dist - rDot;
      if (dDot < 1) col = blend(col, [52, 211, 153], 0.5 - dDot);

      const idx = (y * size + x) * 3;
      rgb[idx] = Math.round(col[0]);
      rgb[idx + 1] = Math.round(col[1]);
      rgb[idx + 2] = Math.round(col[2]);
    }
  }

  return encodeRGBPNG(size, size, rgb);
}

const specs = [
  ['apple-touch-icon-180.png', 180, false],
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-512-maskable.png', 512, true],
];

for (const [filename, sz, mask] of specs) {
  writeFileSync(join(OUT_DIR, filename), renderApertureIcon(sz, mask));
}
console.log('Generated PWA icons in public/icons');
