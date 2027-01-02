// M7 character creator / wardrobe.
// new CharacterScene(game, { mode: 'create'|'edit', profile, owned, onDone(profile|null) })
//   profile = { name, farmName, pronouns: 'they'|'she'|'he', look }
//   owned   = { part: [ids] } — style pieces that may be chosen (missing part = every option)
// Left: live preview (walking sheet turning through 4 directions, portrait). Right: rows — Name and Farm (typed in
// create mode, shown locked in edit mode), Pronouns, Preset, Randomize, every PARTS row, Done.
// Confirm on Done pops the scene and calls onDone(cleanProfile(profile)). Esc: edit mode cancels (onDone(null));
// create mode asks first. Text fields: Interact/Enter/click starts typing, Enter keeps, Esc reverts.
// M8: started from a pad or the mouse, a text field also opens an on-screen keyboard (letters, digits, ' - .,
// Space, Del, Done; aA switches case). Pad: arrows move, A types, B deletes, Start finishes. Keyboard typing still works.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar } from '../ui/Tooltip.js';
import { Menu } from '../ui/Menu.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { characterSheet } from '../gfx/characters.js';
import { portraitFor } from '../gfx/portraits.js';
import {
  PARTS, PRESETS, PRONOUNS, PRONOUN_LABELS, DEFAULT_PROFILE, randomLook, cleanProfile, labelOf,
} from '../data/wardrobe.js';

const ROW = 11;
const LEFT_W = 132;
const NAME_MAX = 12;
const FARM_MAX = 16;
const TYPABLE = /^[A-Za-z0-9 '\-.]$/;
const TURN = ['down', 'left', 'up', 'right'];
const same = (a, b) => a === b || (a == null && b == null);

// On-screen keyboard: rows of keys; span = width in key units (10 units per row).
const K = (label, act = label, span = 1) => ({ label, act, span });
export const OSK_ROWS = [
  [...'ABCDEFGHIJ'].map((c) => K(c)),
  [...'KLMNOPQRST'].map((c) => K(c)),
  [...'UVWXYZ'].map((c) => K(c)).concat([K("'"), K('-'), K('.'), K('Del', 'Backspace')]),
  [...'0123456789'].map((c) => K(c)),
  [K('aA', 'shift', 2), K('Space', ' ', 4), K('Done', 'Enter', 4)],
];
const OSK_KEY_H = 12;
/** Unit offset of each key in a row. */
const unitStart = (row, c) => row.slice(0, c).reduce((n, k) => n + k.span, 0);

export class CharacterScene {
  constructor(game, { mode = 'create', profile = null, owned = null, onDone = null } = {}) {
    this.game = game;
    this.mode = mode === 'edit' ? 'edit' : 'create';
    this.owned = owned && typeof owned === 'object' ? owned : null;
    this.onDone = typeof onDone === 'function' ? onDone : () => {};
    const base = profile || DEFAULT_PROFILE;
    this.profile = {
      name: String(base.name ?? DEFAULT_PROFILE.name).slice(0, NAME_MAX),
      farmName: String(base.farmName ?? DEFAULT_PROFILE.farmName).slice(0, FARM_MAX),
      pronouns: PRONOUNS.includes(base.pronouns) ? base.pronouns : 'they',
      look: { ...DEFAULT_PROFILE.look, ...(base.look || {}) },
    };
    this.opaque = this.mode === 'create';
    this.t = 0;
    this.scroll = 0;
    this.presetIndex = -1;
    this.editing = null; // 'name' | 'farmName' while typing
    this.osk = null; // { r, c, lower } while the on-screen keyboard is open
    this.editBackup = '';
    this.skipTick = false;
    this.confirm = null;
    this.closed = false;
    this.rects = [];
    this.keyHandler = (e) => this.onKey(e);
    this.rows = this.buildRows();
    this.index = Math.max(0, this.rows.findIndex((r) => !r.locked));
  }

  // ---- rows ---------------------------------------------------------------------------------
  buildRows() {
    const locked = this.mode === 'edit';
    const rows = [
      { kind: 'text', key: 'name', label: 'Name', max: NAME_MAX, locked },
      { kind: 'text', key: 'farmName', label: 'Farm name', max: FARM_MAX, locked },
      { kind: 'pronouns', label: 'Pronouns' },
      { kind: 'preset', label: 'Preset' },
      { kind: 'random', label: 'Randomize' },
    ];
    for (const part of PARTS) rows.push({ kind: part.kind === 'color' ? 'color' : 'style', key: part.key, label: part.label, part });
    rows.push({ kind: 'done', label: this.mode === 'create' ? 'Start farming' : 'Done' });
    return rows;
  }

  /** Options a row may cycle through (style rows are limited to owned pieces). */
  optionsFor(part) {
    const all = part.options || [];
    if (part.kind === 'color') return all;
    const own = this.owned?.[part.key];
    if (!Array.isArray(own)) return all;
    const list = all.filter((o) => own.some((x) => same(x, o)));
    return list.length ? list : [this.profile.look[part.key] ?? all[0]];
  }

  move(dir) {
    const n = this.rows.length;
    for (let k = 0; k < n; k++) {
      this.index = (this.index + dir + n) % n;
      if (!this.rows[this.index].locked) return;
    }
  }

  cycle(row, dir) {
    if (!row || row.locked) return;
    if (row.kind === 'pronouns') {
      const i = PRONOUNS.indexOf(this.profile.pronouns);
      this.profile.pronouns = PRONOUNS[(i + dir + PRONOUNS.length) % PRONOUNS.length];
    } else if (row.kind === 'preset') {
      const n = PRESETS.length;
      if (!n) return;
      this.presetIndex = this.presetIndex < 0 ? (dir > 0 ? 0 : n - 1) : (this.presetIndex + dir + n) % n;
      this.applyPreset(PRESETS[this.presetIndex]);
    } else if (row.kind === 'style' || row.kind === 'color') {
      const opts = this.optionsFor(row.part);
      if (!opts.length) return;
      const cur = this.profile.look[row.key];
      const i = opts.findIndex((o) => same(o, cur));
      const next = i < 0 ? (dir > 0 ? 0 : opts.length - 1) : (i + dir + opts.length) % opts.length;
      this.profile.look[row.key] = opts[next];
      this.presetIndex = -1;
    }
  }

  applyPreset(preset) {
    if (!preset?.look) return;
    const look = { ...this.profile.look };
    for (const [k, v] of Object.entries(preset.look)) {
      const part = PARTS.find((p) => p.key === k);
      // a preset never hands out a piece the wardrobe does not own
      if (part && part.kind === 'style' && !this.optionsFor(part).some((o) => same(o, v))) continue;
      look[k] = v;
    }
    this.profile.look = look;
  }

  randomize() {
    const owned = {};
    for (const p of PARTS) if (p.kind === 'style') owned[p.key] = this.optionsFor(p);
    try {
      this.profile.look = { ...this.profile.look, ...randomLook(Math.random, owned) };
    } catch {
      /* keep the current look */
    }
    this.presetIndex = -1;
  }

  activate(row) {
    if (!row) return;
    if (row.locked) {
      uiSound(this.game, 'ui_error');
      this.game.toast?.('Your name and farm name stay as they are.');
    } else if (row.kind === 'text') this.startEdit(row.key, { osk: this.game.input?.lastDevice !== 'keyboard' });
    else if (row.kind === 'random') this.randomize();
    else if (row.kind === 'done') this.finish();
    else this.cycle(row, 1);
  }

  // ---- text entry ---------------------------------------------------------------------------
  startEdit(key, { osk = false } = {}) {
    if (this.editing || this.mode !== 'create') return;
    this.editing = key;
    this.editBackup = this.profile[key];
    this.osk = osk ? { r: 0, c: 0, lower: false } : null;
    globalThis.window?.addEventListener?.('keydown', this.keyHandler, true);
  }

  stopEdit(keep = true) {
    if (!this.editing) return;
    if (!keep) this.profile[this.editing] = this.editBackup;
    this.profile[this.editing] = this.profile[this.editing].replace(/\s+/g, ' ').replace(/^ /, '');
    this.editing = null;
    this.osk = null;
    globalThis.window?.removeEventListener?.('keydown', this.keyHandler, true);
    this.skipTick = true; // the Enter/Esc that ended typing must not also press a row
  }

  /** One typed key (also used by tests): a character, 'Backspace', 'Enter' or 'Escape'. */
  typeKey(key) {
    if (!this.editing) return false;
    const row = this.rows.find((r) => r.key === this.editing);
    const max = row?.max || NAME_MAX;
    const cur = this.profile[this.editing];
    if (key === 'Enter') this.stopEdit(true);
    else if (key === 'Escape') this.stopEdit(false);
    else if (key === 'Backspace') this.profile[this.editing] = cur.slice(0, -1);
    else if (typeof key === 'string' && TYPABLE.test(key)) {
      if (cur.length >= max) return true;
      if (key === ' ' && (!cur.length || cur.endsWith(' '))) return true;
      this.profile[this.editing] = cur + key;
    } else return false;
    return true;
  }

  onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.typeKey(e.key)) {
      e.preventDefault?.();
      e.stopPropagation?.();
    }
  }

  // ---- on-screen keyboard (M8) -------------------------------------------------------------
  oskKey() {
    const o = this.osk;
    return o ? OSK_ROWS[o.r]?.[o.c] || null : null;
  }

  /** Move the key cursor; up/down keep roughly the same horizontal place. */
  oskMove(dx, dy) {
    const o = this.osk;
    if (!o) return;
    if (dx) {
      const row = OSK_ROWS[o.r];
      o.c = (o.c + dx + row.length) % row.length;
    }
    if (dy) {
      const from = OSK_ROWS[o.r];
      const mid = unitStart(from, o.c) + from[o.c].span / 2;
      o.r = (o.r + dy + OSK_ROWS.length) % OSK_ROWS.length;
      const to = OSK_ROWS[o.r];
      let best = 0;
      for (let c = 0; c < to.length; c++) if (unitStart(to, c) <= mid) best = c;
      o.c = best;
    }
  }

  /** Press an on-screen key (also used by tests): returns what it did. */
  oskPress(key = this.oskKey()) {
    if (!key || !this.editing) return null;
    if (key.act === 'shift') {
      this.osk.lower = !this.osk.lower;
      uiSound(this.game, 'ui_move');
      return 'shift';
    }
    const ch = key.act.length === 1 && this.osk?.lower ? key.act.toLowerCase() : key.act;
    const before = this.profile[this.editing];
    this.typeKey(ch);
    if (key.act === 'Enter') uiSound(this.game, 'ui_select');
    else if (key.act === 'Backspace') uiSound(this.game, 'ui_back');
    else uiSound(this.game, this.editing && this.profile[this.editing] === before ? 'ui_error' : 'dialogue_blip');
    return ch;
  }

  updateOsk(input, m) {
    if (input.nav('left')) this.oskMove(-1, 0);
    if (input.nav('right')) this.oskMove(1, 0);
    if (input.nav('up')) this.oskMove(0, -1);
    if (input.nav('down')) this.oskMove(0, 1);
    if (['left', 'right', 'up', 'down'].some((d) => input.nav(d))) uiSound(this.game, 'ui_move');
    if (m.moved || m.clicked) {
      const hit = this.oskRects?.find((r) => pointInRect(m.x, m.y, r));
      if (hit) {
        this.osk.r = hit.r;
        this.osk.c = hit.c;
        if (m.clicked) return void this.oskPress();
      } else if (m.clicked && !(this.oskPanel && pointInRect(m.x, m.y, this.oskPanel))) {
        // a click outside the keyboard keeps what was typed
        uiSound(this.game, 'ui_select');
        return void this.stopEdit(true);
      }
    }
    if (input.pressed('cancel')) return void this.oskPress(K('Del', 'Backspace')); // pad B deletes (keyboard Esc is typed)
    if (input.pressed('pause')) return void this.oskPress(K('Done', 'Enter'));
    if (input.confirmPressed()) this.oskPress();
  }

  // ---- finishing ----------------------------------------------------------------------------
  finish() {
    if (this.mode === 'create') {
      for (const [key, msg] of [['name', 'Give your farmer a name first.'], ['farmName', 'Give your farm a name first.']]) {
        if (this.profile[key].trim()) continue;
        uiSound(this.game, 'ui_error');
        this.game.toast?.(msg);
        this.index = this.rows.findIndex((r) => r.key === key);
        return;
      }
    }
    let out;
    try {
      out = cleanProfile(this.profile);
    } catch {
      out = { ...this.profile, look: { ...this.profile.look } };
    }
    this.close(out);
  }

  close(result) {
    if (this.closed) return;
    this.closed = true;
    this.stopEdit(true);
    this.game.pop(this);
    this.onDone(result);
  }

  askCancel() {
    this.confirm = new Menu(
      [
        { label: 'Keep creating', onSelect: () => (this.confirm = null) },
        { label: 'Back to save slots', onSelect: () => this.close(null) },
      ],
      { width: 170, title: 'Discard this farmer?' },
    );
  }

  exit() {
    globalThis.window?.removeEventListener?.('keydown', this.keyHandler, true);
  }

  // ---- update -------------------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked || this.closed) return;
    if (this.skipTick) {
      this.skipTick = false;
      return;
    }
    const input = this.game.input;
    const m = input.mouse || {};
    if (this.editing) {
      if (this.osk) return void this.updateOsk(input, m);
      // typing owns the keyboard; a click elsewhere keeps what was typed
      if (m.clicked) this.stopEdit(true);
      return;
    }
    if (this.confirm) {
      if (input.pressed('cancel')) this.confirm = null;
      else this.confirm.update(input);
      return;
    }
    navSounds(this.game); // M8: ui_back / ui_select / ui_move for this tick
    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.mode === 'create') this.askCancel();
      else this.close(null);
      return;
    }
    if (input.nav('up')) this.move(-1);
    if (input.nav('down')) this.move(1);
    const row = this.rows[this.index];
    if (input.nav('left')) this.cycle(row, -1);
    if (input.nav('right')) this.cycle(row, 1);
    if (m.wheel) this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll + Math.sign(m.wheel)));
    if (m.moved || m.clicked) {
      for (const r of this.rects) {
        if (!pointInRect(m.x, m.y, r)) continue;
        const target = this.rows[r.i];
        if (r.kind === 'row' && !target.locked) this.index = r.i;
        if (!m.clicked) continue;
        if (r.kind === 'prev') this.cycle(target, -1);
        else if (r.kind === 'next') this.cycle(target, 1);
        else if (r.kind === 'swatch') {
          this.profile.look[target.key] = r.value;
          this.presetIndex = -1;
        } else if (r.kind === 'row') this.activate(target);
        break;
      }
      if (m.clicked) return;
    }
    if (input.confirmPressed()) this.activate(row);
  }

  // ---- layout -------------------------------------------------------------------------------
  layout() {
    const g = this.game;
    const w = Math.min(g.width - 12, 430);
    const h = Math.min(g.height - 22, 246);
    const x = Math.round((g.width - w) / 2);
    const y = Math.max(2, Math.round((g.height - h) / 2) - 6);
    const visible = Math.max(4, Math.floor((h - 30) / ROW));
    return { x, y, w, h, listX: x + LEFT_W + 6, listW: w - LEFT_W - 18, listY: y + 22, visible };
  }

  maxScroll() {
    return Math.max(0, this.rows.length - this.layout().visible);
  }

  // ---- render -------------------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = this.mode === 'create' ? '#1c1424' : 'rgba(18,12,24,0.55)';
    ctx.fillRect(0, 0, g.width, g.height);
    const L = this.layout();
    drawPanel(ctx, L.x, L.y, L.w, L.h, 'wood');
    drawText(ctx, this.mode === 'create' ? 'New Farmer' : 'Wardrobe', L.x + 12, L.y + 9, { color: P.frame });
    this.renderPreview(ctx, L);
    this.renderRows(ctx, L);

    if (this.editing && this.osk) {
      this.renderOsk(ctx, L);
      drawHintBar(ctx, g, [['interact', 'type'], ['cancel', 'delete'], ['pause', 'done']], { mouse: 'Click the keys, or type' });
    } else if (this.editing) drawHintBar(ctx, g, [['confirm', 'keep'], ['cancel', 'undo']], { mouse: 'Type a name' });
    else {
      const hints = [['up', 'choose'], ['left', 'change'], ['interact', 'select'], ['cancel', this.mode === 'create' ? 'back' : 'close']];
      drawHintBar(ctx, g, hints, { mouse: 'Click arrows or swatches' });
    }

    if (this.confirm) {
      ctx.fillStyle = 'rgba(18,12,24,0.5)';
      ctx.fillRect(0, 0, g.width, g.height);
      this.confirm.render(ctx, Math.round((g.width - this.confirm.width) / 2), Math.round((g.height - this.confirm.height) / 2));
    }
  }

  renderOsk(ctx, L) {
    const units = 10;
    const kw = Math.max(14, Math.floor((L.listW - 8) / units));
    const pw = kw * units + 8;
    const ph = OSK_ROWS.length * (OSK_KEY_H + 1) + 20;
    const px = L.listX + Math.round((L.listW - pw) / 2);
    const py = L.y + L.h - ph - 6;
    this.oskPanel = { x: px, y: py, w: pw, h: ph };
    this.oskRects = [];
    drawPanel(ctx, px, py, pw, ph, 'paper');
    const field = this.rows.find((r) => r.key === this.editing);
    drawText(ctx, `${field?.label || 'Name'}: ${this.profile[this.editing] || ''}`, px + 6, py + 5, { color: P.text });
    const lower = this.osk.lower;
    OSK_ROWS.forEach((row, r) => {
      row.forEach((key, c) => {
        const kx = px + 4 + unitStart(row, c) * kw;
        const ky = py + 16 + r * (OSK_KEY_H + 1);
        const w = key.span * kw - 1;
        const sel = this.osk.r === r && this.osk.c === c;
        drawPanel(ctx, kx, ky, w, OSK_KEY_H, sel ? 'select' : 'slot');
        const label = key.act.length === 1 && lower ? key.label.toLowerCase() : key.label;
        drawText(ctx, label, kx + w / 2, ky + 2, { color: key.act === 'Enter' ? P.goldDark : P.text, align: 'center' });
        this.oskRects.push({ x: kx, y: ky, w, h: OSK_KEY_H, r, c });
      });
    });
  }

  renderPreview(ctx, L) {
    const px = L.x + 10;
    const py = L.y + 22;
    const pw = LEFT_W - 8;
    const ph = L.h - 34;
    drawPanel(ctx, px, py, pw, ph, 'slot');
    const look = this.profile.look;
    const dir = TURN[Math.floor(this.t / 1.6) % TURN.length];
    const frame = Math.floor(this.t * 6) % 4;
    const blink = this.t % 3.2 < 0.12;
    const scale = ph >= 150 ? 3 : 2;
    try {
      const sheet = characterSheet(look);
      const feetX = px + 34;
      const feetY = py + 8 + 32 * scale;
      ctx.fillStyle = 'rgba(60,40,30,0.25)';
      ctx.fillRect(Math.round(feetX - 5 * scale), Math.round(feetY - scale), 10 * scale, 2 * scale);
      ctx.save();
      ctx.translate(feetX, feetY);
      ctx.scale(scale, scale);
      sheet.draw(ctx, dir, frame, 0, 0, { blink });
      ctx.restore();
    } catch {
      drawText(ctx, '?', px + 34, py + 50, { color: P.textSoft, align: 'center' });
    }
    try {
      const pic = portraitFor(look, 'happy');
      drawPanel(ctx, px + pw - 46, py + 4, 44, 44, 'paper');
      ctx.drawImage(pic, px + pw - 44, py + 6);
    } catch {
      /* no portrait */
    }
    const by = py + ph - 32;
    drawText(ctx, this.profile.name || '...', px + pw / 2, by, { color: P.text, align: 'center' });
    drawText(ctx, PRONOUN_LABELS[this.profile.pronouns] || this.profile.pronouns, px + pw / 2, by + 10, { color: P.textSoft, align: 'center' });
    drawText(ctx, `${this.profile.farmName || '...'} Farm`, px + pw / 2, by + 20, { color: P.goldDark, align: 'center' });
  }

  renderRows(ctx, L) {
    this.rects = [];
    const n = this.rows.length;
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + L.visible) this.scroll = this.index - L.visible + 1;
    this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll));
    const labelW = 62;
    for (let k = 0; k < L.visible; k++) {
      const i = this.scroll + k;
      const row = this.rows[i];
      if (!row) break;
      const rx = L.listX;
      const ry = L.listY + k * ROW;
      const rect = { x: rx, y: ry, w: L.listW, h: ROW, kind: 'row', i };
      const sel = i === this.index;
      if (sel) drawPanel(ctx, rx, ry, L.listW, ROW, 'select');
      const vx = rx + labelW;
      const vw = L.listW - labelW - 2;
      if (row.kind === 'random' || row.kind === 'done') {
        const label = row.kind === 'done' ? row.label : 'Randomize look';
        drawText(ctx, label, rx + L.listW / 2, ry + 2, { color: row.kind === 'done' ? P.goldDark : P.text, align: 'center' });
        this.rects.push(rect);
        continue;
      }
      drawText(ctx, row.label, rx + 3, ry + 2, { color: sel ? P.text : P.textSoft });
      if (row.kind === 'text') {
        const val = this.profile[row.key] || '';
        const typing = this.editing === row.key;
        drawPanel(ctx, vx, ry + 1, vw, ROW - 2, typing ? 'paper' : 'slot');
        drawText(ctx, val || (typing ? '' : '(empty)'), vx + 3, ry + 2, { color: val && !row.locked ? P.text : P.textSoft });
        if (typing && this.t % 1 < 0.55) {
          ctx.fillStyle = P.text;
          ctx.fillRect(vx + 4 + (val ? measure(val) : 0), ry + 2, 1, 7);
        }
        if (row.locked) drawLock(ctx, vx + vw - 8, ry + 2);
        else drawText(ctx, `${val.length}/${row.max}`, vx + vw - 3, ry + 2, { color: P.textSoft, align: 'right' });
      } else if (row.kind === 'color') {
        this.renderSwatches(ctx, row, i, vx, ry, vw);
      } else {
        drawText(ctx, '<', vx + 2, ry + 2, { color: P.frame });
        drawText(ctx, '>', vx + vw - 6, ry + 2, { color: P.frame });
        const extra = this.countLabel(row);
        const right = vx + vw - 12 - (extra ? measure(extra) + 6 : 0); // keep the value clear of the n/N counter
        drawText(ctx, this.valueLabel(row), Math.round((vx + 10 + right) / 2), ry + 2, { color: P.text, align: 'center' });
        if (extra) drawText(ctx, extra, vx + vw - 12, ry + 2, { color: P.textSoft, align: 'right' });
        this.rects.push({ x: vx, y: ry, w: 12, h: ROW, kind: 'prev', i });
        this.rects.push({ x: vx + vw - 12, y: ry, w: 12, h: ROW, kind: 'next', i });
      }
      this.rects.push(rect);
    }
    if (this.scroll > 0) drawText(ctx, '\u25b2', L.listX + L.listW + 2, L.listY, { color: P.frame });
    if (this.scroll + L.visible < n) drawText(ctx, '\u25bc', L.listX + L.listW + 2, L.listY + (L.visible - 1) * ROW + 2, { color: P.frame });
  }

  valueLabel(row) {
    if (row.kind === 'pronouns') return PRONOUN_LABELS[this.profile.pronouns] || this.profile.pronouns;
    if (row.kind === 'preset') return this.presetIndex >= 0 ? PRESETS[this.presetIndex]?.name || '-' : 'Custom';
    const v = this.profile.look[row.key];
    if (row.key === 'glasses') return v ? 'Round glasses' : 'None';
    return labelOf(v);
  }

  countLabel(row) {
    if (row.kind !== 'style') return '';
    const opts = this.optionsFor(row.part);
    const i = opts.findIndex((o) => same(o, this.profile.look[row.key]));
    return opts.length > 1 && i >= 0 ? `${i + 1}/${opts.length}` : '';
  }

  renderSwatches(ctx, row, i, vx, ry, vw) {
    const opts = this.optionsFor(row.part);
    const cur = this.profile.look[row.key];
    const inPalette = opts.includes(cur);
    const sw = Math.max(4, Math.min(9, Math.floor((vw - (inPalette ? 0 : 12)) / Math.max(1, opts.length)) - 1));
    let sx = vx + 1;
    if (!inPalette && cur) {
      // a colour from an older save: shown first so it is never lost from view
      ctx.fillStyle = P.outline;
      ctx.fillRect(sx, ry, sw + 2, ROW);
      ctx.fillStyle = cur;
      ctx.fillRect(sx + 1, ry + 1, sw, ROW - 2);
      sx += sw + 5;
    }
    opts.forEach((c, k) => {
      const x = sx + k * (sw + 1);
      const isCur = c === cur;
      ctx.fillStyle = isCur ? P.outline : P.parchmentDark;
      ctx.fillRect(x - 1, ry + (isCur ? 0 : 1), sw + 2, ROW - (isCur ? 0 : 2));
      ctx.fillStyle = c;
      ctx.fillRect(x, ry + (isCur ? 1 : 2), sw, ROW - (isCur ? 2 : 4));
      if (isCur) {
        ctx.fillStyle = P.white;
        ctx.fillRect(x, ry + 1, sw, 1);
      }
      this.rects.push({ x: x - 1, y: ry, w: sw + 2, h: ROW, kind: 'swatch', i, value: c });
    });
  }
}

function drawLock(ctx, x, y) {
  const rows = ['.###.', '#...#', '#...#', '#####', '##.##', '#####'];
  ctx.fillStyle = P.textSoft;
  rows.forEach((r, j) => {
    for (let k = 0; k < 5; k++) if (r[k] === '#') ctx.fillRect(x + k, y + j, 1, 1);
  });
}
