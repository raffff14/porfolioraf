// Pixel UI panels drawn procedurally (no image assets).
// Phase 2 polish (P2-E): soft drop shadows under raised panels, a carved bevel on the wood frame, 'hover' and
// 'disabled' row styles, and small shared widgets (buttons, scroll bars, the bobbing selection caret).
import { P } from '../gfx/palette.js';
import { drawText } from '../gfx/font.js';

const SHADOW = 'rgba(18,12,24,0.32)';
const SHADOW_SOFT = 'rgba(18,12,24,0.16)';

/** 1-px pixel drop shadow along the bottom and right edges of a w x h box (rounded corners respected). */
export function drawShadow(ctx, x, y, w, h) {
  ctx.fillStyle = SHADOW;
  ctx.fillRect(x + 2, y + h, w - 3, 1);
  ctx.fillRect(x + w, y + 2, 1, h - 3);
  ctx.fillStyle = SHADOW_SOFT;
  ctx.fillRect(x + 3, y + h + 1, w - 4, 1);
  ctx.fillRect(x + w + 1, y + 3, 1, h - 4);
  ctx.fillRect(x + w - 1, y + h - 1, 1, 1);
}

/**
 * style: 'wood' (parchment inside a carved wood frame), 'dark' (night-blue glass), 'paper' (plain card),
 * 'slot' (inset well, used for list rows/inventory cells), 'select' (highlighted row), 'hover' (mouse-over row),
 * 'disabled' (greyed button/row). opts.shadow: false to skip the drop shadow of raised styles.
 */
export function drawPanel(ctx, x, y, w, h, style = 'wood', opts) {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  const f = (c, fx, fy, fw, fh) => {
    ctx.fillStyle = c;
    ctx.fillRect(fx, fy, fw, fh);
  };
  const shadow = opts?.shadow !== false;
  if (style === 'wood') {
    if (shadow) drawShadow(ctx, x, y, w, h);
    f(P.frameDark, x + 1, y, w - 2, h);
    f(P.frameDark, x, y + 1, w, h - 2);
    f(P.frame, x + 1, y + 1, w - 2, h - 2);
    f(P.frameLight, x + 2, y + 1, w - 4, 1);
    f(P.frameLight, x + 1, y + 2, 1, h - 4);
    f(P.frameShade, x + 2, y + h - 2, w - 4, 1); // carved bevel: darker lower and right edges
    f(P.frameShade, x + w - 2, y + 2, 1, h - 4);
    f(P.parchmentDark, x + 4, y + 4, w - 8, h - 8);
    f(P.parchment, x + 5, y + 5, w - 10, h - 10);
    f(P.parchmentLight, x + 5, y + 5, w - 10, 1); // a lit top edge on the paper
    // corner studs
    for (const [cx, cy] of [[x + 2, y + 2], [x + w - 4, y + 2], [x + 2, y + h - 4], [x + w - 4, y + h - 4]]) {
      f(P.gold, cx, cy, 2, 2);
      f(P.goldDark, cx + 1, cy + 1, 1, 1);
    }
  } else if (style === 'dark') {
    if (shadow) drawShadow(ctx, x, y, w, h);
    ctx.fillStyle = 'rgba(28,20,38,0.88)';
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    f(P.uiDarkEdge, x + 1, y, w - 2, 1);
    f(P.uiDarkEdge, x + 1, y + h - 1, w - 2, 1);
    f(P.uiDarkEdge, x, y + 1, 1, h - 2);
    f(P.uiDarkEdge, x + w - 1, y + 1, 1, h - 2);
    f(P.uiDarkLight, x + 2, y + 1, w - 4, 1);
  } else if (style === 'paper') {
    if (shadow) drawShadow(ctx, x, y, w, h);
    f(P.frameDark, x + 1, y, w - 2, h);
    f(P.frameDark, x, y + 1, w, h - 2);
    f(P.parchment, x + 1, y + 1, w - 2, h - 2);
    f(P.parchmentLight, x + 1, y + 1, w - 2, 1);
    f(P.parchmentDark, x + 1, y + h - 2, w - 2, 1);
  } else if (style === 'slot') {
    f(P.parchmentDark, x, y, w, h);
    f('#cfb486', x, y, w, 1);
    f('#cfb486', x, y, 1, h);
  } else if (style === 'select') {
    f(P.highlight, x, y, w, h);
    f('#fbe9a6', x, y, w, 1);
    f('#d9b24c', x, y + h - 1, w, 1);
  } else if (style === 'hover') {
    f(P.hover, x, y, w, h);
    f('#fff6d8', x, y, w, 1);
    f('#e2c98f', x, y + h - 1, w, 1);
  } else if (style === 'disabled') {
    f(P.frameDark, x + 1, y, w - 2, h);
    f(P.frameDark, x, y + 1, w, h - 2);
    f(P.parchmentDark, x + 1, y + 1, w - 2, h - 2);
    f('#d4bb8b', x + 1, y + h - 2, w - 2, 1);
  }
}

/**
 * A pressable button: paper normally, yellow when focused, a warm wash on mouse-over, greyed when disabled.
 * state: { focus, hover, disabled }. Returns the rect (store it for mouse hit tests).
 */
export function drawButton(ctx, r, label, state) {
  const disabled = !!state?.disabled;
  const style = disabled ? 'disabled' : state?.focus ? 'select' : 'paper';
  drawPanel(ctx, r.x, r.y, r.w, r.h, style);
  if (!disabled && !state?.focus && state?.hover) drawPanel(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 3, 'hover');
  if (!disabled && state?.focus) {
    // 1-px outline so the focused button reads as a button, not a highlighted row
    ctx.fillStyle = P.frameDark;
    ctx.fillRect(r.x + 1, r.y, r.w - 2, 1);
    ctx.fillRect(r.x + 1, r.y + r.h - 1, r.w - 2, 1);
    ctx.fillRect(r.x, r.y + 1, 1, r.h - 2);
    ctx.fillRect(r.x + r.w - 1, r.y + 1, 1, r.h - 2);
  }
  if (label) drawText(ctx, label, r.x + r.w / 2, r.y + Math.floor((r.h - 7) / 2), { color: disabled ? P.textDisabled : P.text, align: 'center' });
  return r;
}

/** Small right-pointing caret that bobs 1 px (keyboard/gamepad selection marker). */
export function drawCaret(ctx, x, y, t, color = P.frame) {
  const dx = Math.sin(t * 7) > 0.2 ? 1 : 0;
  x = Math.round(x) + dx;
  y = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 5);
  ctx.fillRect(x + 1, y + 1, 1, 3);
  ctx.fillRect(x + 2, y + 2, 1, 1);
}

/** Down-pointing caret that bobs (e.g. above the selected hotbar slot). */
export function drawDownCaret(ctx, x, y, t, color = P.highlight) {
  const dy = Math.sin(t * 6) > 0 ? 1 : 0;
  x = Math.round(x);
  y = Math.round(y) + dy;
  ctx.fillStyle = P.outline;
  ctx.fillRect(x - 3, y - 1, 7, 1);
  ctx.fillRect(x - 3, y, 1, 1);
  ctx.fillRect(x + 3, y, 1, 1);
  ctx.fillRect(x - 2, y + 1, 1, 1);
  ctx.fillRect(x + 2, y + 1, 1, 1);
  ctx.fillRect(x - 1, y + 2, 1, 1);
  ctx.fillRect(x + 1, y + 2, 1, 1);
  ctx.fillRect(x, y + 3, 1, 1);
  ctx.fillStyle = color;
  ctx.fillRect(x - 2, y, 5, 1);
  ctx.fillRect(x - 1, y + 1, 3, 1);
  ctx.fillRect(x, y + 2, 1, 1);
}

/**
 * Thin vertical scroll bar for a list showing `visible` of `total` rows from `first`. Draws nothing when the
 * list fits. (x, y, h) is the track: 3 px wide.
 */
export function drawScrollbar(ctx, x, y, h, first, visible, total) {
  if (!(total > visible) || h < 6) return;
  x = Math.round(x);
  y = Math.round(y);
  const th = Math.max(4, Math.round((h * visible) / total));
  const maxFirst = total - visible;
  const ty = y + Math.round(((h - th) * Math.max(0, Math.min(maxFirst, first))) / maxFirst);
  ctx.fillStyle = P.parchmentDark;
  ctx.fillRect(x, y, 3, h);
  ctx.fillStyle = '#cfb486';
  ctx.fillRect(x + 1, y, 1, h);
  ctx.fillStyle = P.frame;
  ctx.fillRect(x, ty, 3, th);
  ctx.fillStyle = P.frameLight;
  ctx.fillRect(x, ty, 1, th);
}

/**
 * Bobbing ▲ / ▼ markers telling there is more above/below a list. (x, top) and (x, bottom) are their centres.
 */
export function drawMoreArrows(ctx, x, top, bottom, canUp, canDown, t, color = P.frame) {
  const b = Math.sin(t * 5) > 0 ? 1 : 0;
  if (canUp) drawText(ctx, '\u25b2', x, top - 3 - b, { color, align: 'center' });
  if (canDown) drawText(ctx, '\u25bc', x, bottom - 5 + b, { color, align: 'center' });
}

/** Little bobbing prompt bubble drawn above interactables. */
export function drawPromptBubble(ctx, x, y, t) {
  const bob = Math.round(Math.sin(t * 5) * 1.5);
  x = Math.round(x);
  y = Math.round(y + bob);
  ctx.fillStyle = P.outline;
  ctx.fillRect(x - 5, y - 8, 11, 9);
  ctx.fillRect(x - 6, y - 7, 13, 7);
  ctx.fillRect(x - 1, y + 1, 3, 2);
  ctx.fillStyle = P.white;
  ctx.fillRect(x - 5, y - 7, 11, 7);
  ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = P.text;
  // three dots
  ctx.fillRect(x - 3, y - 4, 1, 1);
  ctx.fillRect(x, y - 4, 1, 1);
  ctx.fillRect(x + 3, y - 4, 1, 1);
}
