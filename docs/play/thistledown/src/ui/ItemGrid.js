// Reusable item-slot grid (keyboard / gamepad cursor + mouse hover) and the held-stack "hand"
// shared by the inventory and chest screens.
import { drawPanel } from './frame.js';
import { drawItemIcon } from '../gfx/icons.js';
import { getItem } from '../data/items.js';
import { pointInRect } from '../core/util.js';
import { P } from '../gfx/palette.js';

export const CELL = 18;

/** 1-px frame around a cell. */
export function frameCell(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 1, y - 1, w + 2, 1);
  ctx.fillRect(x - 1, y + h, w + 2, 1);
  ctx.fillRect(x - 1, y, 1, h);
  ctx.fillRect(x + w, y, 1, h);
}

/** One item slot: inset well + icon (with quality star and count). */
export function drawSlot(ctx, x, y, stack, { size = CELL, dim = false, tint = null } = {}) {
  drawPanel(ctx, x, y, size, size, 'slot');
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
  }
  if (!stack) return;
  if (dim) ctx.globalAlpha = 0.35;
  const o = Math.floor((size - 16) / 2);
  drawItemIcon(ctx, stack.id, x + o, y + o, { quality: stack.quality, qty: stack.qty });
  ctx.globalAlpha = 1;
}

/**
 * A cols x rows view onto inventory slots [start, start + cols*rows).
 * The scene owns focus; the grid owns its cursor and its on-screen rects.
 */
export class ItemGrid {
  constructor(inventory, { cols = 12, rows = 3, start = 0, cell = CELL, gap = 0, tintRow = -1 } = {}) {
    this.inventory = inventory;
    this.cols = cols;
    this.rows = rows;
    this.start = start;
    this.cell = cell;
    this.gap = gap;
    this.tintRow = tintRow;
    this.index = 0;
    this.x = 0;
    this.y = 0;
  }

  get count() {
    return Math.max(0, Math.min(this.cols * this.rows, this.inventory.slots.length - this.start));
  }
  get width() {
    return this.cols * (this.cell + this.gap) - this.gap;
  }
  get height() {
    return this.rows * (this.cell + this.gap) - this.gap;
  }
  /** Inventory slot index under the cursor. */
  get slot() {
    return this.start + this.index;
  }
  get stack() {
    return this.inventory.slots[this.slot] || null;
  }

  cellRect(i) {
    const c = i % this.cols;
    const r = Math.floor(i / this.cols);
    return { x: this.x + c * (this.cell + this.gap), y: this.y + r * (this.cell + this.gap), w: this.cell, h: this.cell };
  }

  /** Grid-relative index under a screen point, or -1. */
  hit(mx, my) {
    if (mx < this.x || my < this.y || mx >= this.x + this.width || my >= this.y + this.height) return -1;
    for (let i = 0; i < this.count; i++) if (pointInRect(mx, my, this.cellRect(i))) return i;
    return -1;
  }

  /**
   * Keyboard/gamepad cursor movement. Returns 'up'|'down'|'left'|'right' when the cursor tries to
   * leave the grid on that side (the scene moves focus), otherwise null.
   */
  navigate(input) {
    const c = this.index % this.cols;
    const r = Math.floor(this.index / this.cols);
    const lastRow = Math.floor((this.count - 1) / this.cols);
    if (input.nav('left')) {
      if (c === 0) return 'left';
      this.index--;
    }
    if (input.nav('right')) {
      if (c === this.cols - 1 || this.index === this.count - 1) return 'right';
      this.index++;
    }
    if (input.nav('up')) {
      if (r === 0) return 'up';
      this.index -= this.cols;
    }
    if (input.nav('down')) {
      if (r >= lastRow) return 'down';
      this.index = Math.min(this.count - 1, this.index + this.cols);
    }
    return null;
  }

  /** Mouse hover moves the cursor. Returns the hovered index or -1. */
  hover(input) {
    const m = input.mouse;
    const i = this.hit(m.x, m.y);
    if (i >= 0 && (m.moved || m.clicked || m.rightClicked)) this.index = i;
    return i;
  }

  /**
   * opts: { active: cursor shown, selected: inventory slot index to mark (hotbar),
   *         dim: (stack) => bool, t: time for the cursor pulse }
   */
  render(ctx, x, y, { active = true, selected = -1, dim = null, t = 0 } = {}) {
    this.x = Math.round(x);
    this.y = Math.round(y);
    for (let i = 0; i < this.count; i++) {
      const r = this.cellRect(i);
      const s = this.inventory.slots[this.start + i];
      const row = Math.floor(i / this.cols);
      drawSlot(ctx, r.x, r.y, s, {
        size: this.cell,
        dim: !!(s && dim && dim(s)),
        tint: row === this.tintRow ? 'rgba(247,215,116,0.18)' : null,
      });
      if (this.start + i === selected) frameCell(ctx, r.x, r.y, r.w, r.h, P.goldDark);
    }
    if (active && this.count) {
      const r = this.cellRect(this.index);
      const pulse = Math.sin(t * 6) > 0 ? P.highlight : '#fff3c4';
      frameCell(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, P.frameDark);
      frameCell(ctx, r.x, r.y, r.w, r.h, pulse);
    }
  }
}

/** Draws a held stack following the mouse, or floating above the keyboard cursor cell. */
export function drawHeld(ctx, stack, input, cursorRect) {
  if (!stack) return;
  let x;
  let y;
  if (input.lastDevice === 'mouse' && input.mouse.x >= 0) {
    x = input.mouse.x + 2;
    y = input.mouse.y + 2;
  } else if (cursorRect) {
    x = cursorRect.x + 6;
    y = cursorRect.y - 8;
  } else return;
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = P.outline;
  ctx.fillRect(Math.round(x) + 2, Math.round(y) + 14, 12, 2);
  ctx.globalAlpha = 1;
  drawItemIcon(ctx, stack.id, Math.round(x), Math.round(y), { quality: stack.quality, qty: stack.qty });
}

/**
 * The stack in the player's hand while rearranging items.
 * primary(): pick up / drop / merge / swap. secondary(): pick up half, or drop one.
 */
export class Hand {
  constructor() {
    this.stack = null;
  }

  get empty() {
    return !this.stack;
  }

  primary(inv, i) {
    if (!this.stack) {
      this.stack = inv.take(i);
      return !!this.stack;
    }
    this.stack = inv.put(i, this.stack);
    return true;
  }

  secondary(inv, i) {
    const cur = inv.slots[i];
    if (!this.stack) {
      if (!cur) return false;
      this.stack = inv.take(i, Math.ceil(cur.qty / 2));
      return true;
    }
    const sameKind = cur && cur.id === this.stack.id && cur.quality === this.stack.quality;
    if (cur && !sameKind) return false;
    const one = { id: this.stack.id, qty: 1, quality: this.stack.quality };
    const left = inv.put(i, one);
    if (left) return false; // slot full
    this.stack.qty -= 1;
    if (this.stack.qty <= 0) this.stack = null;
    return true;
  }

  /** Puts the held stack back into the first inventory that takes it. Returns true when the hand is empty. */
  stow(...inventories) {
    for (const inv of inventories) {
      if (!this.stack || !inv) break;
      const left = inv.add(this.stack.id, this.stack.qty, this.stack.quality);
      this.stack = left > 0 ? { ...this.stack, qty: left } : null;
    }
    return !this.stack;
  }
}

/** Moves a whole stack from slot i of `from` into `to` (merging first). Returns true if anything moved. */
export function quickMove(from, i, to) {
  const s = from.slots[i];
  if (!s) return false;
  const left = to.add(s.id, s.qty, s.quality);
  if (left === s.qty) return false;
  if (left > 0) s.qty = left;
  else from.slots[i] = null;
  return true;
}

export const isTool = (id) => getItem(id)?.category === 'tool';
