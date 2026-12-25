// Custom app icon: precision brass/warm-cream tape strip with crisp ticks and vermilion crosshair.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
}

function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

mkdirSync('icons', { recursive: true });

const BG_TOP = [36, 42, 38];       // deep charcoal-pine drafting mat
const BG_BOT = [27, 32, 29];
const TAPE_TOP = [244, 232, 198];  // muted brass-cream steel tape
const TAPE_BOT = [226, 206, 160];
const TAPE_EDGE = [194, 162, 92];
const INK = [35, 38, 36];
const RED = [196, 62, 43];         // vermilion nail crosshair
const PAPER = [250, 248, 242];
const SUBTLE_GRID = [48, 56, 51];

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n * 0.5;
  const cy = n * 0.5;
  const tapeH = n * 0.34;
  const tapeW = n * 0.84;
  const tapeTop = cy - tapeH * 0.5;
  const tapeBot = cy + tapeH * 0.5;
  const tapeLeft = cx - tapeW * 0.5;
  const tapeRight = cx + tapeW * 0.5;
  const aa = Math.max(1, n / 180);

  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1);
    data[rowOffset] = 0;
    const ny = y / (n - 1);
    const bgBase = mix(BG_TOP, BG_BOT, ny);

    for (let x = 0; x < n; x++) {
      let col = bgBase;
      const px = x + 0.5;
      const py = y + 0.5;

      // Subtle architectural blueprint rule lines on the mat
      const gStep = n * 0.125;
      const gx = Math.abs(((px - cx) % gStep + gStep * 1.5) % gStep - gStep * 0.5);
      const gy = Math.abs(((py - cy) % gStep + gStep * 1.5) % gStep - gStep * 0.5);
      if (gx < n * 0.003 || gy < n * 0.003) {
        col = mix(col, SUBTLE_GRID, 0.7);
      }

      // Soft shadow below tape strip
      const shDist = sdRoundRect(px, py - n * 0.025, cx, cy, tapeW * 0.5, tapeH * 0.5, n * 0.04);
      if (shDist < n * 0.05) {
        const s = 1 - Math.max(0, shDist) / (n * 0.05);
        col = mix(col, [12, 15, 13], s * 0.42);
      }

      // Steel tape body
      const tDist = sdRoundRect(px, py, cx, cy, tapeW * 0.5, tapeH * 0.5, n * 0.036);
      if (tDist < aa) {
        const cov = Math.max(0, Math.min(1, 0.5 - tDist / aa));
        const ty = Math.max(0, Math.min(1, (py - tapeTop) / tapeH));
        let tapeCol = mix(TAPE_TOP, TAPE_BOT, ty);
        // Subtle metallic brass top/bottom edge band
        if (py - tapeTop < n * 0.022 || tapeBot - py < n * 0.022) {
          tapeCol = mix(tapeCol, TAPE_EDGE, 0.65);
        }
        // Subtle inner highlight line
        if (Math.abs(py - (tapeTop + n * 0.034)) < Math.max(0.6, n * 0.004)) {
          tapeCol = mix(tapeCol, PAPER, 0.55);
        }

        // Precision ruler ticks along top and bottom edge of the tape
        const tickCount = 12;
        const innerLeft = tapeLeft + n * 0.055;
        const innerRight = tapeRight - n * 0.055;
        const step = (innerRight - innerLeft) / tickCount;
        const relX = px - innerLeft;
        if (relX > -n * 0.01 && relX < innerRight - innerLeft + n * 0.01) {
          const nearest = Math.round(relX / step);
          const dTick = Math.abs(relX - nearest * step);
          const isMajor = nearest % 4 === 0;
          const isMid = nearest % 2 === 0;
          const isCenter = nearest === 6;
          const tickThick = isMajor ? n * 0.012 : n * 0.0075;
          const tickLen = isMajor ? tapeH * 0.34 : isMid ? tapeH * 0.24 : tapeH * 0.16;
          const fromTop = py - tapeTop;
          const fromBot = tapeBot - py;
          if (!isCenter && dTick < tickThick && (fromTop < tickLen || fromBot < tickLen * 0.8)) {
            const tCov = Math.max(0, Math.min(1, 0.5 - (dTick - tickThick * 0.5) / aa));
            tapeCol = mix(tapeCol, INK, Math.max(0.85, tCov));
          }
        }

        col = mix(col, tapeCol, cov);
      }

      // Three equal-spacing drilling marks along the tape (left, center hero, right)
      const markPositions = [
        { mx: cx - tapeW * 0.28, hero: false },
        { mx: cx, hero: true },
        { mx: cx + tapeW * 0.28, hero: false }
      ];
      for (const { mx, hero } of markPositions) {
        const dx = px - mx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy);
        if (hero) {
          // Vertical laser-crisp alignment hairline extending outside the tape
          if (Math.abs(dx) < n * 0.012 && Math.abs(dy) < n * 0.30) {
            col = mix(col, RED, 0.96);
          }
          // Outer vermilion ring
          const ringR = n * 0.092;
          const ringW = n * 0.028;
          const dRing = Math.abs(dist - ringR) - ringW * 0.5;
          if (dRing < aa) {
            col = mix(col, RED, Math.max(0, Math.min(1, 0.5 - dRing / aa)));
          }
          // Center white halo + vermilion nail dot
          const dHole = dist - n * 0.056;
          if (dHole < aa) {
            col = mix(col, PAPER, Math.max(0, Math.min(1, 0.5 - dHole / aa)));
          }
          const dPin = dist - n * 0.029;
          if (dPin < aa) {
            col = mix(col, RED, Math.max(0, Math.min(1, 0.5 - dPin / aa)));
          }
        } else {
          // Side secondary drilling pins
          if (Math.abs(dx) < n * 0.008 && Math.abs(dy) < n * 0.23) {
            col = mix(col, INK, 0.72);
          }
          const dDot = dist - n * 0.036;
          if (dDot < aa) {
            col = mix(col, INK, Math.max(0, Math.min(1, 0.5 - dDot / aa)));
          }
          const dCore = dist - n * 0.014;
          if (dCore < aa) {
            col = mix(col, PAPER, Math.max(0, Math.min(1, 0.5 - dCore / aa)));
          }
        }
      }

      const o = rowOffset + 1 + x * 3;
      data[o] = col[0];
      data[o + 1] = col[1];
      data[o + 2] = col[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated custom icons: 180, 192, 512');
