// 40×40 head-and-shoulders portraits for dialogue and the Villagers list, built procedurally from the
// same `look` as the walking sprite (characters.js) and coloured with the same letter palette.
// portraitGrid() is pure (Node-testable); portraitFor() paints, sel-outlines and caches a canvas.
import { DEFAULT_LOOK, lookColours } from './characters.js';
import { paint, selOutline } from './pixel.js';
import { shade } from './palette.js';

export const PORTRAIT_SIZE = 40;
export const EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'blush'];

const N = PORTRAIT_SIZE;
const CX = 20; // the face is symmetric about the line between x=19 and x=20

/** Per-build geometry. oy shifts every head feature down. */
function geometry(build) {
  if (build === 'child') return { oy: 3, rx: 9.6, ryTop: 9.6, ryBot: 9.4, cy: 18, eyeH: 4, shoulderY: 33, shoulderW: 10 };
  if (build === 'elder') return { oy: 1, rx: 9, ryTop: 10, ryBot: 10.5, cy: 18, eyeH: 2, shoulderY: 32, shoulderW: 14 };
  return { oy: 0, rx: 9, ryTop: 10, ryBot: 10.5, cy: 18, eyeH: 3, shoulderY: 31, shoulderW: 15 };
}

export function portraitGrid(lookIn = {}, emotion = 'neutral') {
  const look = { ...DEFAULT_LOOK, ...lookIn };
  const emo = EMOTIONS.includes(emotion) ? emotion : 'neutral';
  const G = geometry(look.build);
  const g = Array.from({ length: N }, () => Array(N).fill('.'));
  const set = (x, y, ch) => {
    if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = ch;
  };
  const get = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? g[y][x] : '.');
  const cy = G.cy + G.oy;

  // ---- head mask (rounder top, slightly tapered jaw)
  const inHead = (x, y) => {
    const dx = x + 0.5 - CX;
    const dy = y + 0.5 - cy;
    if (dy < 0) return (dx / G.rx) ** 2 + (dy / G.ryTop) ** 2 <= 1;
    const rx = G.rx * (1 - 0.2 * (dy / G.ryBot));
    return (dx / rx) ** 2 + (dy / G.ryBot) ** 2 <= 1;
  };
  const inEllipse = (x, y, cx, ecy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - ecy) / ry) ** 2 <= 1;

  // ---- back hair (behind the head)
  const style = look.hairStyle || 'short';
  const hairTop = cy - G.ryTop - 1.5;
  const capBottom = (x) => {
    // y where the cap stops (hairline) for a column
    const base = cy - 6;
    if (style === 'bun' || style === 'ponytail') return base - 1;
    if (style === 'spiky') return base + ((x % 3) === 0 ? 2 : 1);
    if (style === 'curly') return base + ((x % 2) === 0 ? 2 : 1);
    if (style === 'long' || style === 'braid') return x === 17 || x === 18 ? base - 1 : base + (x < 17 ? 1 : 2);
    // M7
    if (style === 'topknot') return base - 1 - (x > 13 && x < 26 ? 1 : 0); // pulled back off the forehead
    if (style === 'pixie') return base + (x < CX + 3 ? 3 - Math.max(0, Math.floor((x - 10) / 4)) : 1); // swept fringe, longest on the left
    if (style === 'waves') return base + ((x % 5) === 2 ? 2 : 1);
    return base + ((x % 4) === 1 ? 2 : 1); // short / bob / twinbuns
  };
  if (style === 'long') {
    for (let y = cy - 8; y <= cy + 16; y++) for (let x = 8; x < 32; x++) {
      const w = 12 - Math.max(0, y - (cy + 12)) * 1.5;
      if (Math.abs(x + 0.5 - CX) <= w) set(x, y, x >= 27 ? 'h' : 'H');
    }
  } else if (style === 'bob') {
    for (let y = cy - 8; y <= cy + 8; y++) for (let x = 8; x < 32; x++) if (Math.abs(x + 0.5 - CX) <= 11.5) set(x, y, y === cy + 8 || x >= 28 ? 'h' : 'H');
  } else if (style === 'curly') {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const bump = ((x * 7 + y * 3) % 5) * 0.12;
      if (inEllipse(x, y, CX, cy - 1, 13 + bump, 13 + bump) && y <= cy + 9) set(x, y, x >= 28 || y >= cy + 7 ? 'h' : 'H');
    }
  } else if (style === 'waves') {
    // M7: shoulder-length, with a wavy outline
    for (let y = cy - 8; y <= cy + 11; y++) for (let x = 7; x < 33; x++) {
      const w = 11.5 + Math.sin((y - cy) / 2.2) * 1.2 - Math.max(0, y - (cy + 8)) * 1.2;
      if (Math.abs(x + 0.5 - CX) <= w) set(x, y, x >= 28 || y >= cy + 10 || (y - cy) % 4 === 3 ? 'h' : 'H');
    }
  } else if (style === 'ponytail') {
    for (let y = cy - 4; y <= cy + 12; y++) {
      const x0 = 28 + Math.round(Math.sin((y - cy) / 3) * 1);
      for (let x = x0; x < x0 + 4; x++) set(x, y, x === x0 + 3 || y > cy + 10 ? 'h' : 'H');
    }
  }

  // ---- shoulders & outfit (in front of back hair)
  drawBody(g, set, look, G);
  if (look.accessory === 'satchelstrap') drawStrap(set, G); // M7
  if (style === 'long') {
    // strands falling over the shoulders, either side of the neck
    for (let y = G.shoulderY - 2; y <= G.shoulderY + 3; y++) for (const x of [CX - 9, CX - 8, CX + 7, CX + 8]) set(x, y, x > CX ? 'h' : 'H');
  }

  // ---- head and ears
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inHead(x, y)) set(x, y, 'S');
  for (let y = cy; y <= cy + 3; y++) {
    let l = -1;
    let r = -1;
    for (let x = 0; x < N; x++) if (inHead(x, y)) { if (l < 0) l = x; r = x; }
    if (l < 0) continue;
    const ch = y === cy || y === cy + 3 ? 's' : 'S';
    set(l - 1, y, ch);
    set(r + 1, y, ch);
  }
  // face shading: right edge and under the jaw
  for (let y = 0; y < N; y++) {
    let right = -1;
    for (let x = N - 1; x >= 0; x--) if (get(x, y) === 'S' && inHead(x, y)) { right = x; break; }
    if (right > 0 && y > cy - 7) set(right, y, 's');
  }
  for (let x = 0; x < N; x++) {
    let bottom = -1;
    for (let y = N - 1; y >= 0; y--) if (inHead(x, y)) { bottom = y; break; }
    if (bottom > 0) set(x, bottom, 's');
  }

  // ---- features
  const ey = cy + 1; // eye row (iris top)
  const eyes = [CX - 6, CX + 3]; // left x of each 3-wide eye
  drawEyes(set, emo, eyes, ey, G.eyeH);
  set(CX, ey + G.eyeH + 1, 's'); // nose
  const my = ey + G.eyeH + 4 - (look.build === 'child' ? 1 : 0);
  if (look.build === 'elder') {
    for (const x of [eyes[0] - 2, eyes[1] + 4]) set(x, ey + 1, 's');
    for (const [x0] of [[eyes[0]], [eyes[1]]]) for (let x = x0; x < x0 + 3; x++) set(x, ey + G.eyeH, 's');
    set(CX - 5, my - 1, 's');
    set(CX + 4, my - 1, 's');
  }
  if (look.build === 'child' || emo === 'blush' || emo === 'happy') {
    const rows = emo === 'blush' ? 2 : 1;
    for (let r = 0; r < rows; r++) for (const x0 of [eyes[0] - 2, eyes[1] + 2]) for (let x = x0; x < x0 + 3; x++) if (inHead(x, ey + G.eyeH + r)) set(x, ey + G.eyeH + r, 'B');
  }
  if (look.beard) drawBeard(set, get, inHead, look.beard, ey, my, cy);
  drawMouth(set, emo, my);

  // ---- front hair
  if (style === 'bald') {
    for (let y = ey - 2; y <= ey + 2; y++) {
      for (const x of [CX - Math.round(G.rx), CX - Math.round(G.rx) + 1]) set(x, y, 'H');
      for (const x of [CX + Math.round(G.rx) - 2, CX + Math.round(G.rx) - 1]) set(x, y, 'h');
    }
    for (const [x, y] of [[15, 0], [16, 0], [14, 1], [15, 1], [15, 2]]) set(x, Math.round(cy - G.ryTop + 2) + y, 'j');
  } else {
    const capRx = style === 'curly' ? 11.5 : 10.5;
    const capRy = style === 'curly' ? 12.5 : 11.5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!inEllipse(x, y, CX, cy - 1, capRx, capRy)) continue;
      if (y >= capBottom(x)) continue;
      set(x, y, x >= CX + 7 || y >= capBottom(x) - 1 ? 'h' : 'H');
    }
    // side locks framing the face
    const sideTo = { short: cy + 1, bob: cy + 8, long: cy + 14, braid: cy + 3, curly: cy + 6, spiky: cy, bun: cy - 2, ponytail: cy - 2, twinbuns: cy + 1, waves: cy + 10, topknot: cy - 3, pixie: cy - 1 }[style] ?? cy;
    for (let y = cy - 6; y <= sideTo; y++) {
      set(CX - Math.round(G.rx) - 1, y, 'H');
      set(CX - Math.round(G.rx), y, y > cy + 2 ? 'h' : 'H');
      set(CX + Math.round(G.rx) - 1, y, 'h');
      set(CX + Math.round(G.rx), y, 'h');
    }
    // shine
    for (const [x, y] of [[14, 0], [15, 0], [16, 0], [13, 1], [14, 1]]) set(x, Math.round(hairTop) + 3 + y, 'L');
    if (style === 'spiky' && !look.hat) {
      for (const sx of [11, 15, 19, 23, 27]) for (let k = 0; k < 4; k++) for (let x = sx - (3 - k) / 2; x <= sx + (3 - k) / 2; x++) set(Math.round(x), Math.round(hairTop) - k + 1, k > 2 ? 'h' : 'H');
    }
    if (style === 'bun' && !look.hat) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inEllipse(x, y, CX, hairTop - 1, 4.2, 3.6)) set(x, y, x >= CX + 2 ? 'h' : 'H');
      for (let x = CX - 3; x < CX + 3; x++) set(x, Math.round(hairTop) + 2, 'R');
    }
    if (style === 'ponytail') set(CX + Math.round(G.rx) + 1, cy - 4, 'R');
    // M7 extras (hidden under a hat, like the bun)
    if (style === 'twinbuns' && !look.hat) {
      for (const bx of [CX - 8, CX + 8]) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inEllipse(x, y, bx, hairTop + 1, 3.6, 3.2)) set(x, y, x >= bx + 1 ? 'h' : 'H');
        set(bx - 1, Math.round(hairTop) - 1, 'L');
        for (let x = bx - 2; x < bx + 2; x++) set(x, Math.round(hairTop) + 4, 'R');
      }
    }
    if (style === 'topknot' && !look.hat) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inEllipse(x, y, CX, hairTop - 2, 3, 2.6)) set(x, y, x >= CX + 1 ? 'h' : 'H');
      for (const [x, y] of [[CX - 3, -6], [CX - 1, -7], [CX + 1, -7], [CX + 2, -6]]) set(x, Math.round(hairTop) + y, 'H');
      for (let x = CX - 2; x < CX + 2; x++) set(x, Math.round(hairTop), 'R');
    }
    if (style === 'waves') {
      for (let y = cy + 2; y <= cy + 10; y += 3) {
        set(CX - Math.round(G.rx) - 2, y, 'H');
        set(CX + Math.round(G.rx) + 1, y + 1, 'h');
      }
    }
    if (style === 'braid') {
      for (let i = 0; i < 16; i++) {
        const y = cy + 2 + i;
        const x = 28 + Math.floor(i / 6);
        set(x, y, i % 2 ? 'h' : 'H');
        set(x + 1, y, i % 2 ? 'H' : 'h');
        set(x + 2, y, 'h');
      }
      for (let x = 30; x < 33; x++) set(x, cy + 15, 'R');
    }
  }

  // brows sit on top of any fringe so the emotion always reads
  drawBrows(set, emo, eyes, ey - 3 - (G.eyeH > 3 ? 1 : 0));
  if (look.glasses) drawGlasses(set, get, eyes, ey, G.eyeH);
  if (look.accessory) drawAccessory(set, get, inHead, look.accessory, cy, hairTop, G); // M7
  if (look.hat) drawHat(set, look.hat, cy, hairTop, G);
  return g;
}

function drawBody(g, set, look, G) {
  const top = G.shoulderY;
  const outfit = look.outfit || 'tee';
  const bodyCh = outfit === 'dress' ? 'D' : outfit === 'coat' || outfit === 'jumper' || outfit === 'tunic' || outfit === 'jacket' || outfit === 'smock' ? 'V' : 'C';
  for (let y = top; y < N; y++) {
    const t = y - top;
    const half = Math.min(G.shoulderW, 6 + t * 4);
    for (let x = 0; x < N; x++) {
      const d = Math.abs(x + 0.5 - CX);
      if (d > half) continue;
      let ch = bodyCh;
      if (x + 0.5 - CX > half - 3) ch = bodyCh === 'V' ? 'v' : bodyCh === 'D' ? 'd' : 'c';
      else if (x + 0.5 - CX < -half + 1.5 && bodyCh === 'C') ch = 'K';
      set(x, y, ch);
    }
  }
  // neck (drawn over the shirt; the head is drawn after and covers its top)
  for (let y = top - 6; y <= top + 2; y++) for (let x = CX - 3; x < CX + 3; x++) set(x, y, y <= top - 4 ? 's' : x >= CX + 1 ? 's' : 'S');
  // neckline
  for (let x = CX - 4; x < CX + 4; x++) set(x, top + 3, outfit === 'coat' ? 'K' : bodyCh === 'D' ? 'd' : 'c');
  if (outfit === 'overalls') {
    for (let y = top + 1; y < N; y++) for (const x of [CX - 7, CX - 6, CX + 5, CX + 6]) set(x, y, x > CX ? 'o' : 'O');
    for (let y = top + 6; y < N; y++) for (let x = CX - 6; x < CX + 6; x++) set(x, y, x >= CX + 4 ? 'o' : 'O');
    set(CX - 6, top + 6, 'W');
    set(CX + 5, top + 6, 'W');
  } else if (outfit === 'vest') {
    for (let y = top + 1; y < N; y++) {
      const half = Math.min(G.shoulderW, 6 + (y - top) * 4);
      for (let x = 0; x < N; x++) {
        const d = x + 0.5 - CX;
        if (Math.abs(d) > half) continue;
        if (Math.abs(d) >= 3 + Math.max(0, (y - top) * 0.5) && Math.abs(d) < half - 1) set(x, y, d > 0 ? 'v' : 'V');
      }
    }
  } else if (outfit === 'apron') {
    for (let y = top + 5; y < N; y++) for (let x = CX - 6; x < CX + 6; x++) set(x, y, x >= CX + 4 ? 'v' : 'V');
    for (let i = 0; i < 5; i++) {
      set(CX - 6 + Math.floor(i / 2), top + 4 - i, 'V');
      set(CX + 5 - Math.floor(i / 2), top + 4 - i, 'v');
    }
  } else if (outfit === 'coat') {
    for (let y = top + 1; y < N; y++) {
      const open = Math.max(0, 4 - Math.floor((y - top) / 2));
      for (let x = CX - open; x < CX + open; x++) set(x, y, y === top + 1 ? 'K' : 'C');
      if (open) {
        set(CX - open - 1, y, 'v');
        set(CX + open, y, 'v');
      }
    }
    set(CX - 2, N - 3, 'W');
  } else if (outfit === 'dress') {
    for (let x = CX - 5; x < CX + 5; x++) set(x, top + 4, 'K');
  } else if (outfit === 'jumper') {
    // M7: knit body, shirt collar at the neck, ribbed hem
    for (let x = CX - 3; x < CX + 3; x++) set(x, top + 3, 'K');
    for (let y = top + 5; y < N - 2; y += 2) for (let x = CX - 8; x < CX + 8; x++) if ((x + y) % 4 === 0 && Math.abs(x + 0.5 - CX) < Math.min(G.shoulderW, 6 + (y - top) * 4) - 3) set(x, y, 'v');
    for (let x = 0; x < N; x++) if (g[N - 2][x] === 'V' || g[N - 2][x] === 'v') set(x, N - 2, x % 2 ? 'v' : 'V');
  } else if (outfit === 'tunic') {
    // M7: a slit neckline and a belt with a buckle
    for (let y = top + 3; y <= top + 6; y++) set(CX - 1, y, 'K'), set(CX, y, y === top + 3 ? 'K' : 'c');
    for (let x = CX - 8; x < CX + 8; x++) set(x, N - 3, 'T');
    set(CX - 1, N - 3, 'W');
    set(CX, N - 3, 'W');
  } else if (outfit === 'jacket') {
    // M7: open front over the shirt, lapels, a pocket each side
    for (let y = top + 1; y < N; y++) {
      for (let x = CX - 3; x < CX + 3; x++) set(x, y, y === top + 1 ? 'K' : 'C');
      set(CX - 4, y, y < top + 5 ? 'v' : 'V');
      set(CX + 3, y, 'v');
    }
    for (let x = CX - 9; x < CX - 5; x++) set(x, N - 4, 'v');
    for (let x = CX + 5; x < CX + 9; x++) set(x, N - 4, 'v');
  } else if (outfit === 'smock') {
    // M7: a broad white collar and a front pocket
    for (let y = top + 2; y <= top + 4; y++) {
      const half = 7 - (y - top - 2) * 2;
      for (let x = CX - half; x < CX + half; x++) set(x, y, 'e');
    }
    for (let x = CX - 4; x < CX + 1; x++) set(x, N - 5, 'v');
    for (let y = N - 5; y < N - 1; y++) set(CX - 4, y, 'v'), set(CX, y, 'v');
  }
}

/** M7: a satchel strap across the chest, from the right shoulder down to the left hip. */
function drawStrap(set, G) {
  const top = G.shoulderY;
  for (let i = 0; i <= N - top; i++) {
    const x = CX - 9 + Math.round(i * 1.6);
    set(x, top + i, 'J');
    set(x + 1, top + i, 'U');
  }
}

const BROWS = {
  neutral: [[0, 0], [1, 0], [2, 0]],
  happy: [[0, 0], [1, -1], [2, 0]],
  blush: [[0, 0], [1, -1], [2, 0]],
  surprised: [[0, -1], [1, -2], [2, -1]],
  sad: [[0, 0], [1, -1], [2, -2]], // inner end (x=2 on the left brow) raised
  angry: [[0, -2], [1, -1], [2, 0]], // inner end lowered
};

function drawBrows(set, emo, eyes, y) {
  const shape = BROWS[emo] || BROWS.neutral;
  for (const [dx, dy] of shape) {
    set(eyes[0] + dx, y + dy, 'h');
    set(eyes[1] + 2 - dx, y + dy, 'h'); // mirrored so "inner" means toward the nose on both
  }
}

function drawEyes(set, emo, eyes, ey, h) {
  for (const x0 of eyes) {
    if (emo === 'happy') {
      set(x0, ey + 1, 'E');
      set(x0 + 1, ey, 'E');
      set(x0 + 2, ey + 1, 'E');
      continue;
    }
    const rows = [];
    if (emo === 'surprised') rows.push('EEE', 'eIe', ...Array(Math.max(1, h - 1)).fill('eee'));
    else if (emo === 'sad' || emo === 'blush') rows.push('...', 'EEE', ...Array(Math.max(1, h - 1)).fill('eII'));
    else if (emo === 'angry') rows.push('...', 'EEE', ...Array(Math.max(1, h - 1)).fill('III'));
    else rows.push('EEE', 'eII', ...Array(Math.max(0, h - 1)).fill('III'));
    rows.forEach((r, i) => {
      for (let k = 0; k < 3; k++) if (r[k] !== '.') set(x0 + k, ey - 1 + i, r[k]);
    });
  }
}

function drawMouth(set, emo, my) {
  const c = CX;
  const line = (x0, x1, y, ch = 'M') => {
    for (let x = x0; x <= x1; x++) set(x, y, ch);
  };
  if (emo === 'happy') {
    set(c - 3, my - 1, 'M');
    set(c + 2, my - 1, 'M');
    line(c - 2, c + 1, my, 'E');
    line(c - 1, c, my + 1, 'M');
  } else if (emo === 'sad') {
    line(c - 2, c + 1, my);
    set(c - 3, my + 1, 'M');
    set(c + 2, my + 1, 'M');
  } else if (emo === 'angry') {
    line(c - 3, c + 2, my);
    set(c - 3, my + 1, 'M');
    set(c + 2, my + 1, 'M');
  } else if (emo === 'surprised') {
    line(c - 1, c, my - 1);
    set(c - 2, my, 'M');
    line(c - 1, c, my, 'E');
    set(c + 1, my, 'M');
    line(c - 1, c, my + 1);
  } else if (emo === 'blush') {
    line(c - 1, c, my);
    set(c - 2, my - 1, 'M');
    set(c + 1, my - 1, 'M');
  } else {
    line(c - 2, c + 1, my);
  }
}

function drawBeard(set, get, inHead, kind, ey, my, cy) {
  if (kind === 'mustache') {
    for (let x = CX - 4; x < CX + 4; x++) set(x, my - 1, 'H');
    for (let x = CX - 3; x < CX + 3; x++) set(x, my - 2, 'H');
    set(CX - 4, my, 'h');
    set(CX + 3, my, 'h');
    return;
  }
  for (let y = ey + 2; y < 40; y++) for (let x = 0; x < 40; x++) {
    if (!inHead(x, y)) continue;
    const jaw = y >= my - 2 || Math.abs(x + 0.5 - CX) > 6;
    if (!jaw) continue;
    if (kind === 'full') set(x, y, x >= CX + 5 || y >= cy + 9 ? 'h' : 'H');
    else if ((x * 7 + y * 3) % 4 === 0) set(x, y, 'u');
  }
  if (kind === 'full') for (let x = CX - 4; x < CX + 4; x++) set(x, my - 1, 'H');
}

function drawGlasses(set, get, eyes, ey, h) {
  for (const x0 of eyes) {
    // glass: tint the skin inside the rim so the frames read as clear lenses, not shades
    for (let y = ey - 1; y < ey + h; y++) for (let x = x0 - 1; x <= x0 + 3; x++) if (get(x, y) === 'S' || get(x, y) === 's') set(x, y, 'n');
    for (let x = x0 - 1; x <= x0 + 3; x++) {
      set(x, ey - 2, 'g');
      set(x, ey + h, 'g');
    }
    for (let y = ey - 2; y <= ey + h; y++) {
      set(x0 - 1, y, 'g');
      set(x0 + 3, y, 'g');
    }
  }
  for (let x = eyes[0] + 4; x < eyes[1] - 1; x++) set(x, ey - 1, 'g');
  set(eyes[0] - 2, ey - 1, 'g');
  set(eyes[1] + 4, ey - 1, 'g');
}

/** M7: scarf, earrings and a flower pin (the strap is drawn with the body). */
function drawAccessory(set, get, inHead, acc, cy, hairTop, G) {
  if (acc === 'scarf') {
    const top = G.shoulderY;
    for (let y = top - 2; y <= top + 2; y++) {
      const half = 6 + (y - top + 2);
      for (let x = CX - half; x < CX + half; x++) set(x, y, y === top + 2 || x >= CX + half - 2 ? 'x' : 'X');
    }
    for (let y = top + 3; y < N; y++) for (const x of [CX - 5, CX - 4]) set(x, y, x === CX - 4 || y === N - 1 ? 'x' : 'X');
    for (let x = CX - 6; x <= CX - 3; x++) set(x, N - 1, 'x');
  } else if (acc === 'earrings') {
    let l = -1;
    let r = -1;
    for (let x = 0; x < N; x++) if (inHead(x, cy + 3)) { if (l < 0) l = x; r = x; }
    if (l >= 0) for (const x of [l - 1, r + 1]) {
      set(x, cy + 4, 'W');
      set(x, cy + 5, 'W');
      set(x, cy + 6, 'y');
    }
  } else if (acc === 'flowerpin') {
    const fx = CX + 7;
    const fy = Math.round(hairTop) + 6;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, 1]]) set(fx + dx, fy + dy, 'r');
    set(fx, fy, 'y');
    set(fx + 2, fy + 1, 'l');
    set(fx + 2, fy + 2, 'l');
  }
}

function drawHat(set, hat, cy, hairTop, G) {
  const top = Math.round(hairTop);
  if (hat === 'straw') {
    for (let y = top - 3; y <= top + 4; y++) for (let x = CX - 7; x < CX + 7; x++) set(x, y, x >= CX + 4 ? 'Z' : 'Y');
    for (let x = CX - 7; x < CX + 7; x++) set(x, top + 3, 'R');
    for (let y = top + 5; y <= top + 7; y++) {
      const half = 17 - (y - top - 5);
      for (let x = CX - half; x < CX + half; x++) set(x, y, y === top + 7 || x >= CX + half - 3 ? 'Z' : 'Y');
    }
  } else if (hat === 'cap') {
    for (let y = top - 2; y <= top + 5; y++) {
      const half = Math.min(10.5, 5 + (y - top + 2) * 2);
      for (let x = 0; x < 40; x++) if (Math.abs(x + 0.5 - CX) <= half) set(x, y, x >= CX + 6 ? 'q' : 'Q');
    }
    for (let x = CX - 9; x < CX + 9; x++) {
      set(x, top + 6, 'q');
      set(x, top + 7, 'q');
    }
    set(CX - 1, top - 2, 'W');
    set(CX, top - 2, 'W');
  } else if (hat === 'kerchief') {
    for (let y = top - 1; y <= top + 6; y++) {
      const half = Math.min(11, 5 + (y - top + 1) * 2);
      for (let x = 0; x < 40; x++) {
        if (Math.abs(x + 0.5 - CX) > half) continue;
        set(x, y, (x + y * 3) % 6 === 0 ? 'e' : x >= CX + 7 ? 'q' : 'Q');
      }
    }
    for (let x = CX - 11; x < CX + 11; x++) set(x, top + 7, 'q');
    for (const [x, y] of [[31, 8], [32, 8], [32, 9], [33, 9], [32, 10], [33, 11]]) set(x, top + y - 1, 'Q');
  } else if (hat === 'beanie') {
    for (let y = top - 3; y <= top + 4; y++) {
      const half = Math.min(11, 4 + (y - top + 3) * 2);
      for (let x = 0; x < 40; x++) if (Math.abs(x + 0.5 - CX) <= half) set(x, y, x >= CX + 7 ? 'q' : 'Q');
    }
    for (let y = top + 5; y <= top + 6; y++) for (let x = CX - 11; x < CX + 11; x++) set(x, y, x % 2 ? 'q' : 'Q');
    for (let y = top - 7; y <= top - 3; y++) for (let x = CX - 3; x < CX + 3; x++) if (Math.abs(x + 0.5 - CX) + Math.abs(y + 5 - top) <= 3.5) set(x, y, 'k');
  } else if (hat === 'sunhat') {
    // M7: a floppy cream brim with a ribbon in the outfit colour
    for (let y = top - 4; y <= top + 3; y++) {
      const half = Math.min(8, 5 + (y - top + 4));
      for (let x = CX - half; x < CX + half; x++) set(x, y, x >= CX + half - 2 ? 'z' : 'w');
    }
    for (let x = CX - 8; x < CX + 8; x++) set(x, top + 2, 'X');
    for (let y = top + 4; y <= top + 7; y++) {
      const half = 16 - Math.max(0, y - top - 5) * 2;
      for (let x = CX - half; x < CX + half; x++) set(x, y, y === top + 7 || Math.abs(x + 0.5 - CX) > half - 3 ? 'z' : 'w');
    }
    for (const x of [CX - 15, CX + 14]) set(x, top + 8, 'z');
  } else if (hat === 'beret') {
    // M7: flat, tilted to the right, with a little stalk
    for (let y = top - 3; y <= top + 3; y++) {
      const half = Math.min(13, 6 + (y - top + 3) * 2.5);
      const c = CX + 2;
      for (let x = 0; x < 40; x++) if (Math.abs(x + 0.5 - c) <= half) set(x, y, x >= c + half - 3 || y === top + 3 ? 'q' : 'Q');
    }
    for (let x = CX - 10; x < CX + 11; x++) set(x, top + 4, 'q');
    set(CX + 1, top - 4, 'q');
    set(CX + 1, top - 5, 'q');
  } else if (hat === 'woolcap') {
    // M7: knit in the outfit colour, with ear flaps
    for (let y = top - 3; y <= top + 5; y++) {
      const half = Math.min(11, 4 + (y - top + 3) * 2);
      for (let x = 0; x < 40; x++) if (Math.abs(x + 0.5 - CX) <= half) set(x, y, x >= CX + 7 ? 'x' : (x + y) % 3 === 0 ? 'x' : 'X');
    }
    for (let x = CX - 11; x < CX + 11; x++) set(x, top + 6, x % 2 ? 'x' : 'X');
    for (let y = top + 7; y <= top + 12; y++) for (const x0 of [CX - 12, CX + 9]) for (let x = x0; x < x0 + 3; x++) if (y < top + 12 || x === x0 + 1) set(x, y, x === x0 + 2 ? 'x' : 'X');
  } else if (hat === 'flowercrown') {
    // M7: leaves round the head with pink, yellow and blue flowers
    const y0 = top + 4;
    for (let x = CX - 12; x < CX + 12; x++) set(x, y0 + (Math.abs(x + 0.5 - CX) > 9 ? 1 : 0), 'l');
    const petals = ['r', 'y', 'b', 'r', 'y', 'r', 'b'];
    petals.forEach((p, i) => {
      const fx = CX - 11 + i * 4 - (i > 3 ? 0 : 1);
      const fy = y0 - 1 + (i === 0 || i === 6 ? 1 : 0);
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) set(fx + dx, fy + dy, p);
      set(fx, fy, p === 'y' ? 'r' : 'y');
    });
  } else if (hat === 'bandana') {
    // M7: a folded band across the forehead, knotted at the side
    const y0 = Math.round(cy - 6);
    for (let y = y0; y <= y0 + 3; y++) for (let x = CX - 11; x < CX + 11; x++) set(x, y, y === y0 + 3 ? 'x' : (x * 3 + y) % 7 === 0 ? 'e' : 'X');
    for (const [x, y] of [[CX + 11, y0 + 1], [CX + 12, y0 + 2], [CX + 12, y0 + 3], [CX + 13, y0 + 4], [CX + 13, y0 + 5], [CX + 11, y0 + 4], [CX + 11, y0 + 5]]) set(x, y, 'X');
  }
}

const cache = new Map();

/** Cached 40×40 portrait canvas (transparent background, sel-outlined). */
export function portraitFor(look = {}, emotion = 'neutral') {
  const full = { ...DEFAULT_LOOK, ...look };
  const key = `${JSON.stringify(full)}|${emotion}`;
  if (cache.has(key)) return cache.get(key);
  const grid = portraitGrid(full, emotion);
  const colours = { ...lookColours(full), k: shade(full.capColor || '#c95a4a', 0.35), n: shade(full.skin, 0.42) };
  const c = paint(N, N, (ctx) => {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const ch = grid[y][x];
        if (ch === '.') continue;
        ctx.fillStyle = colours[ch] || '#ff00ff';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  selOutline(c);
  cache.set(key, c);
  return c;
}
