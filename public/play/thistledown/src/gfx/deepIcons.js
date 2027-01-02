// Phase 3 mine item icons (16x16, outlined by icons.js): bombs, the glow jar, the glowcap, shell boots, two rings and
// the two lamps made from monster drops (data/deep.js).
import { shade } from './palette.js';

function px(ctx, x, y, c, w = 1, h = 1) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}
const ramp = (c) => [shade(c, -0.45), shade(c, -0.2), c, shade(c, 0.35)];

function ball(ctx, cx, cy, rx, ry, r) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const v = Math.sqrt(1 - d) * 0.55 - dx * 0.35 - dy * 0.45;
      px(ctx, x, y, r[v < -0.1 ? 0 : v < 0.25 ? 1 : v < 0.6 ? 2 : 3]);
    }
  }
}

function fuse(ctx, x, y) {
  px(ctx, x, y - 2, '#c8b080', 1, 2);
  px(ctx, x + 1, y - 3, '#c8b080', 2, 1);
  px(ctx, x + 3, y - 4, '#fff2a0');
  px(ctx, x + 4, y - 4, '#f6a040');
  px(ctx, x + 3, y - 5, '#f6a040');
}

function ring(ctx, metal, stone) {
  const m = ramp(metal);
  for (let a = 0; a < 40; a++) {
    const t = (a / 40) * Math.PI * 2;
    const x = Math.round(7.5 + Math.cos(t) * 4.5);
    const y = Math.round(9.5 + Math.sin(t) * 4.5);
    px(ctx, x, y, t > Math.PI ? m[3] : t > 0.4 && t < 2.2 ? m[1] : m[2]);
  }
  stone(ctx);
}

export const DEEP_ICONS = {
  pip_popper(ctx) {
    ball(ctx, 7.5, 10, 4.5, 4.5, ramp('#b8674a'));
    px(ctx, 3, 10, '#7a3c2a', 9, 1); // seam of the clay
    fuse(ctx, 7, 6);
  },
  rubble_rouser(ctx) {
    ball(ctx, 7.5, 9.5, 6, 5.2, ['#4e4844', '#6d6662', '#958e88', '#c8c0b8']);
    for (const x of [4, 7, 10]) px(ctx, x, 6, '#5a5450', 1, 7); // shell ridges
    px(ctx, 2, 9, '#8a5a34', 11, 2); // leather strap
    px(ctx, 7, 9, '#e8c86a', 2, 2);
    fuse(ctx, 7, 5);
  },
  deepknock_keg(ctx) {
    px(ctx, 3, 5, '#7a4a2a', 10, 10);
    px(ctx, 2, 7, '#7a4a2a', 12, 6);
    for (const x of [4, 7, 10]) px(ctx, x, 5, '#9a6238', 2, 10);
    px(ctx, 2, 7, '#5c6672', 12, 1);
    px(ctx, 2, 12, '#5c6672', 12, 1);
    px(ctx, 3, 7, '#c8d0da', 3, 1);
    px(ctx, 3, 5, '#b87a48', 10, 1);
    px(ctx, 6, 9, '#d8c49a', 4, 2); // horn stopper
    fuse(ctx, 7, 5);
  },
  glow_jar(ctx) {
    px(ctx, 5, 2, '#8a5a34', 6, 2);
    px(ctx, 5, 2, '#b8804a', 6, 1);
    px(ctx, 4, 4, '#a8d8c8', 8, 11);
    px(ctx, 3, 6, '#a8d8c8', 10, 8);
    px(ctx, 4, 8, '#4ac0a0', 8, 6);
    px(ctx, 5, 9, '#a8ffe0', 5, 3);
    px(ctx, 6, 10, '#ffffff', 2, 1);
    px(ctx, 4, 5, '#ffffff', 1, 4);
  },
  glowcap(ctx) {
    px(ctx, 7, 8, '#d8e8e0', 3, 7);
    px(ctx, 9, 8, '#9ab8b0', 1, 7);
    ball(ctx, 8, 6.5, 6, 4, ramp('#4ab8c8'));
    px(ctx, 2, 8, '#1e5a6a', 12, 1);
    for (const [x, y] of [[5, 5], [9, 4], [11, 6], [7, 7]]) px(ctx, x, y, '#e0fff8', x === 9 ? 2 : 1, 1);
  },
  moth_lamp(ctx) {
    px(ctx, 6, 1, '#a8602e', 4, 1);
    px(ctx, 4, 2, '#d8904c', 8, 2);
    px(ctx, 4, 4, '#fff0c0', 8, 8);
    px(ctx, 4, 4, '#a8602e', 1, 8);
    px(ctx, 11, 4, '#6a3a22', 1, 8);
    px(ctx, 5, 7, '#c0a8e0', 2, 3); // the moth-wing glimmer
    px(ctx, 9, 7, '#c0a8e0', 2, 3);
    px(ctx, 7, 6, '#8a70b0', 2, 5);
    px(ctx, 3, 12, '#d8904c', 10, 2);
    px(ctx, 3, 14, '#6a3a22', 10, 1);
  },
  wisp_bowl(ctx) {
    ball(ctx, 8, 10, 6.5, 4.5, ramp('#a86a4a'));
    ctx.clearRect(0, 0, 16, 9);
    px(ctx, 2, 8, '#d89a72', 12, 1);
    px(ctx, 3, 9, '#4a2a22', 10, 1);
    px(ctx, 6, 9, '#f6a040', 4, 1);
    for (const [x, y, c] of [[7, 7, '#ff9a3a'], [8, 6, '#c8c0cc'], [9, 5, '#aaa2b0'], [8, 4, '#aaa2b0'], [7, 3, '#7a7280'], [6, 2, '#7a7280'], [5, 6, '#aaa2b0'], [5, 5, '#7a7280'], [11, 6, '#aaa2b0'], [11, 4, '#7a7280']]) px(ctx, x, y, c);
    px(ctx, 5, 14, '#5e3626', 6, 1);
  },
  shellback_boots(ctx) {
    px(ctx, 4, 2, '#6d5a4a', 6, 9);
    px(ctx, 4, 10, '#6d5a4a', 9, 4);
    px(ctx, 4, 2, '#a08a74', 6, 1);
    for (const y of [4, 7]) {
      px(ctx, 5, y, '#958e88', 5, 2);
      px(ctx, 5, y, '#c8c0b8', 4, 1);
    }
    px(ctx, 9, 10, '#958e88', 4, 2);
    px(ctx, 9, 10, '#c8c0b8', 3, 1);
    px(ctx, 3, 14, '#3a2c22', 11, 1);
  },
  horn_ring(ctx) {
    ring(ctx, '#d8904c', (c) => {
      px(c, 6, 3, '#b8a47a', 4, 3);
      px(c, 7, 1, '#d8c49a', 2, 3);
      px(c, 8, 0, '#f4ead0');
      px(c, 6, 3, '#f4ead0', 1, 2);
    });
  },
  wisp_ring(ctx) {
    ring(ctx, '#e0b040', (c) => {
      px(c, 6, 2, '#7a7280', 4, 4);
      px(c, 7, 2, '#e0dae4', 2, 1);
      px(c, 7, 3, '#ff9a3a', 2, 2);
      px(c, 7, 3, '#fff0c0');
      px(c, 9, 0, '#aaa2b0', 1, 2);
    });
  },
};
