// M6 festival results board: placings with ribbons, the player's row highlighted, and the prize line.
// new ResultsScene(game, { title, rows: [{ place, name, score, you }], prize: string|null, onClose })
// Interact / Esc / click closes and calls onClose().
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { drawHintBar } from '../ui/Tooltip.js';

const ROW = 13;
const MAX_ROWS = 8;
const RIBBON = { 1: ['#3a6fc8', '#8fb4f0'], 2: ['#c8443a', '#f09088'], 3: ['#d9b02c', '#f7e08a'] };

export class ResultsScene {
  constructor(game, { title = 'Results', rows = [], prize = null, onClose = null } = {}) {
    this.game = game;
    this.title = String(title || 'Results');
    this.rows = (Array.isArray(rows) ? rows : [])
      .filter((r) => r && typeof r === 'object')
      .map((r, i) => ({ place: Number.isFinite(r.place) ? r.place : i + 1, name: String(r.name ?? '?'), score: r.score, you: !!r.you }))
      .sort((a, b) => a.place - b.place);
    this.prize = prize ? String(prize) : null;
    this.onClose = onClose;
    this.opaque = false;
    this.t = 0;
    this.done = false;
  }

  close() {
    if (this.done) return;
    this.done = true;
    this.game.pop(this);
    this.onClose?.();
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.done || this.t < 0.25) return;
    const input = this.game.input;
    if (input.confirmPressed() || input.pressed('cancel') || input.pressed('pause') || input.mouse?.clicked) this.close();
  }

  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.55)';
    ctx.fillRect(0, 0, g.width, g.height);
    // keep the player's row visible when the list is long
    let rows = this.rows.slice(0, MAX_ROWS);
    const you = this.rows.find((r) => r.you);
    if (you && !rows.includes(you)) rows = [...rows.slice(0, MAX_ROWS - 1), you];
    const pw = 200;
    const prizeLines = this.prize ? wrap(`Prize: ${this.prize}`, pw - 24).slice(0, 3) : [];
    const ph = 30 + Math.max(1, rows.length) * ROW + 8 + prizeLines.length * LINE_HEIGHT + (prizeLines.length ? 6 : 0) + 8;
    const x = Math.round((g.width - pw) / 2);
    const y = Math.max(2, Math.round((g.height - ph) / 2) - 8);
    drawPanel(ctx, x, y, pw, ph, 'wood');
    drawText(ctx, fit(this.title, pw - 20), x + pw / 2, y + 8, { color: P.frame, align: 'center' });
    const ly = y + 22;
    drawPanel(ctx, x + 8, ly, pw - 16, Math.max(1, rows.length) * ROW + 4, 'slot');
    if (!rows.length) drawText(ctx, 'No entries.', x + pw / 2, ly + 4, { color: P.textSoft, align: 'center' });
    rows.forEach((r, i) => {
      const ry = ly + 2 + i * ROW;
      if (r.you) drawPanel(ctx, x + 10, ry, pw - 20, ROW, 'select');
      const rib = RIBBON[r.place];
      const px = x + 14;
      if (rib) {
        ctx.fillStyle = rib[0];
        ctx.fillRect(px, ry + 2, 7, 6);
        ctx.fillRect(px + 1, ry + 8, 2, 3);
        ctx.fillRect(px + 4, ry + 8, 2, 3);
        ctx.fillStyle = rib[1];
        ctx.fillRect(px + 2, ry + 3, 3, 3);
      }
      const label = ordinal(r.place);
      drawText(ctx, label, px + 11, ry + 3, { color: P.textSoft });
      const sc = Number.isFinite(r.score) ? String(Math.round(r.score)) : r.score != null ? String(r.score) : '';
      const sw = sc ? measure(sc) + 6 : 0;
      drawText(ctx, fit(r.you && !/^you$/i.test(r.name) ? `${r.name} (you)` : r.name, pw - 40 - 26 - sw), px + 34, ry + 3, { color: P.text });
      if (sc) drawText(ctx, sc, x + pw - 14, ry + 3, { color: r.you ? P.text : P.textSoft, align: 'right' });
    });
    let py = ly + Math.max(1, rows.length) * ROW + 10;
    prizeLines.forEach((l, i) => drawText(ctx, l, x + pw / 2, py + i * LINE_HEIGHT, { color: P.goldDark, align: 'center' }));
    if (g.top === this) drawHintBar(ctx, g, [['interact', 'Close']]);
  }
}

function ordinal(n) {
  if (!Number.isFinite(n)) return '';
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${s}`;
}

function fit(text, w) {
  text = String(text);
  if (measure(text) <= w) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}...`) > w) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}
