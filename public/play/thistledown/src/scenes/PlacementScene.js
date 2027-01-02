// M7 furniture placement: a ghost of the piece over the map, snapped to tiles.
// new PlacementScene(game, world, { type, variant = 0, from: { x, y } | null, onDone(result) })
//   Arrows / mouse move it; R, Use or click-right rotates (FURNITURE[type].rotates); Interact / click places;
//   Esc cancels. The ghost is green or red from world.canPlaceFurniture(type, x, y, variant) → { ok, msg }.
//   Place → onDone({ x, y, variant }); cancel → onDone(null).
//   Square pieces turn through all 4 facings (0..3 = down/left/right/up); non-square pieces flip 0 <-> 3.
// Drawn over the PlayScene below it, with that scene's camera.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { TILE } from '../core/util.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { FURNITURE } from '../data/furniture.js';
import { getSprite } from '../gfx/sprites.js';

const FACING_NAMES = ['down', 'left', 'right', 'up'];

export class PlacementScene {
  constructor(game, world, { type, variant = 0, from = null, onDone = null } = {}) {
    this.game = game;
    this.world = world;
    this.type = type;
    this.def = FURNITURE[type] || { name: type, fw: 1, fh: 1, rotates: false };
    this.fw = Math.max(1, this.def.fw | 0 || 1);
    this.fh = Math.max(1, this.def.fh | 0 || 1);
    this.variant = Number.isInteger(variant) && variant >= 0 && variant <= 3 ? variant : 0;
    if (this.def.rotates && this.fw !== this.fh && this.variant !== 0 && this.variant !== 3) this.variant = 0;
    this.onDone = typeof onDone === 'function' ? onDone : () => {};
    this.opaque = false;
    this.t = 0;
    this.closed = false;
    this.check = null; // { key, ok, msg }
    const start = from && Number.isFinite(from.x) ? from : this.frontTile();
    this.x = start.x;
    this.y = start.y;
    this.clampPos();
  }

  get map() {
    return this.world?.map || null;
  }

  frontTile() {
    try {
      const t = this.world?.targetTile?.();
      if (t && Number.isFinite(t.x)) return { x: t.x, y: t.y };
    } catch {
      /* fall through */
    }
    const p = this.world?.player;
    if (p && Number.isFinite(p.x)) return { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) };
    return { x: 1, y: 1 };
  }

  /** The play scene underneath (for its camera). */
  get below() {
    const s = this.game.scenes || [];
    for (let i = s.lastIndexOf(this) - 1; i >= 0; i--) if (s[i]?.cam) return s[i];
    for (let i = s.length - 1; i >= 0; i--) if (s[i] !== this && s[i]?.cam) return s[i];
    return null;
  }

  get cam() {
    const c = this.below?.cam;
    return c && Number.isFinite(c.x) ? c : { x: 0, y: 0 };
  }

  /** Keep the ghost on the map and on screen. */
  clampPos() {
    const map = this.map;
    let minX = 0;
    let minY = 0;
    let maxX = (map?.w ?? 999) - this.fw;
    let maxY = (map?.h ?? 999) - this.fh;
    if (this.below) {
      const cam = this.cam;
      minX = Math.max(minX, Math.ceil(cam.x / TILE));
      minY = Math.max(minY, Math.ceil(cam.y / TILE));
      maxX = Math.min(maxX, Math.floor((cam.x + this.game.width) / TILE) - this.fw);
      maxY = Math.min(maxY, Math.floor((cam.y + this.game.height - 18) / TILE) - this.fh);
    }
    this.x = Math.max(minX, Math.min(Math.max(minX, maxX), this.x));
    this.y = Math.max(minY, Math.min(Math.max(minY, maxY), this.y));
  }

  rotate() {
    if (!this.def.rotates) return false;
    if (this.fw === this.fh) {
      // down → left → up → right → down (clockwise on screen)
      const order = [0, 1, 3, 2];
      this.variant = order[(order.indexOf(this.variant) + 1) % 4];
    } else this.variant = this.variant === 3 ? 0 : 3;
    return true;
  }

  placement() {
    const key = `${this.x},${this.y},${this.variant}`;
    if (this.check?.key === key) return this.check;
    let r = { ok: true, msg: '' };
    try {
      const fn = this.world?.canPlaceFurniture;
      if (typeof fn === 'function') r = fn.call(this.world, this.type, this.x, this.y, this.variant) || { ok: false, msg: '' };
    } catch {
      r = { ok: false, msg: "That can't go there." };
    }
    this.check = { key, ok: !!r.ok, msg: r.msg || '' };
    return this.check;
  }

  close(result) {
    if (this.closed) return;
    this.closed = true;
    this.game.pop(this);
    this.onDone(result);
  }

  confirm() {
    const c = this.placement();
    if (!c.ok) {
      uiSound(this.game, 'ui_error');
      this.game.toast?.(c.msg || "That can't go there.");
      return;
    }
    uiSound(this.game, 'place');
    this.close({ x: this.x, y: this.y, variant: this.variant });
  }

  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.closed) return;
    const input = this.game.input;
    const m = input.mouse || {};
    navSounds(this.game, { select: false, click: false }); // M8: placing voices itself
    if (input.pressed('cancel') || input.pressed('pause')) {
      this.close(null);
      return;
    }
    if (input.nav('left')) this.x -= 1;
    if (input.nav('right')) this.x += 1;
    if (input.nav('up')) this.y -= 1;
    if (input.nav('down')) this.y += 1;
    if (input.codePressed?.('KeyR') || input.pressed('use') || input.pressed('hotbarNext') || m.rightClicked) {
      if (this.rotate()) uiSound(this.game, 'ui_move');
      else uiSound(this.game, 'ui_error');
    }
    if (m.moved && m.x >= 0) {
      const cam = this.cam;
      this.x = Math.floor((m.x + cam.x) / TILE) - Math.floor((this.fw - 1) / 2);
      this.y = Math.floor((m.y + cam.y) / TILE) - (this.fh - 1);
    }
    this.clampPos();
    if (m.clicked || input.confirmPressed()) this.confirm();
  }

  render(ctx) {
    const g = this.game;
    const cam = this.cam;
    const sx = this.x * TILE - Math.round(cam.x);
    const sy = this.y * TILE - Math.round(cam.y);
    const c = this.placement();
    const pulse = 0.28 + Math.sin(this.t * 6) * 0.07;
    // footprint
    ctx.fillStyle = c.ok ? `rgba(90,200,110,${pulse})` : `rgba(220,70,60,${pulse})`;
    ctx.fillRect(sx, sy, this.fw * TILE, this.fh * TILE);
    // ghost
    try {
      const obj = { type: this.type, tx: this.x, ty: this.y, variant: this.variant, fw: this.fw, fh: this.fh, data: {}, on: true };
      const sprite = getSprite(obj, this.map, this.world?.season || 'spring');
      if (sprite?.canvas) {
        ctx.globalAlpha = 0.7;
        ctx.drawImage(sprite.canvas, sx + (sprite.ox || 0), sy + (sprite.oy || 0));
        ctx.globalAlpha = 1;
      }
    } catch {
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = c.ok ? '#7ee08a' : '#ff7a6a';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, this.fw * TILE - 1, this.fh * TILE - 1);

    // title + status
    const name = this.def.name || this.type;
    const facing = this.def.rotates ? `  (facing ${FACING_NAMES[this.variant]})` : '';
    const title = `Placing: ${name}${facing}`;
    const tw = measure(title) + 14;
    drawPanel(ctx, Math.round((g.width - tw) / 2), 4, tw, 14, 'dark');
    drawText(ctx, title, g.width / 2, 8, { color: P.parchment, align: 'center' });
    if (!c.ok && c.msg) {
      const mw = measure(c.msg) + 14;
      drawPanel(ctx, Math.round((g.width - mw) / 2), g.height - 32, mw, 14, 'dark');
      drawText(ctx, c.msg, g.width / 2, g.height - 28, { color: '#ff9a8a', align: 'center' });
    }
    const hints = [['up', 'move'], ['interact', 'place']];
    if (this.def.rotates) hints.push(['use', 'rotate']);
    hints.push(['cancel', 'cancel']);
    drawHintBar(ctx, g, hints, { mouse: this.def.rotates ? 'Click place  Right-click rotate' : 'Click to place' });
  }
}
