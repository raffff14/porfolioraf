// Processing machine panel (T5 industry): one Ironwheel machine — name, power, current job (input → output, progress,
// time left), the input and output buffers, what it accepts — and commands: insert from bag (a picker of the stacks
// the machine accepts, via recipeFor), collect all, take back inputs. Reads world.machineAt / world.factory /
// world.industryStatus and acts only through world.machineCommand(key, cmd, arg); every member is optional so the
// screen works before the factory exists.
// T7: a condition line (amber below 50%) and a "Repair (1 kit)" button (machineCommand(key, 'repair')) when the
// machine is worn and the bag holds a repair kit.
import { drawPanel } from '../ui/frame.js';
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { pointInRect } from '../core/util.js';
import { drawHintBar, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { ITEMS } from '../data/items.js';
import { CROPS } from '../data/crops.js';
import { INDUSTRY, ARTISAN, recipeFor, MACHINE_INPUT_CAP, MACHINE_OUTPUT_CAP } from '../data/industry.js';
import { formatDuration } from './RobotScene.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E

const AMBER = '#b07a1e';
const ROW_H = 18;
const ACCEPTS = {
  juice_press: 'Any crop except sunflower',
  dehydrator: '5 of the same crop (not sunflower, pumpkin, cabbage or kale)',
  seed_mill: 'Any crop',
  arc_furnace: 'Copper ore x5',
};
const BUTTONS = [
  { key: 'insert', label: 'Insert from bag' },
  { key: 'collect', label: 'Collect all' },
  { key: 'takeInput', label: 'Take back inputs' },
];

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** Condition 0..1 (missing = like new). */
export const condOf = (o) => Math.max(0, Math.min(1, num(o?.cond, 1)));

/** Repair kits in the bag. */
export function kitCount(world) {
  const inv = world?.inventory;
  if (typeof inv?.count === 'function') {
    const n = inv.count('repair_kit');
    if (Number.isFinite(n)) return n;
  }
  const slots = Array.isArray(inv?.slots) ? inv.slots : [];
  return slots.reduce((a, st) => a + (st?.id === 'repair_kit' ? num(st.qty, 1) : 0), 0);
}

function truncate(text, maxW) {
  text = String(text ?? '');
  if (measure(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

function itemName(id) {
  return ITEMS[id]?.name || ARTISAN[id]?.name || INDUSTRY[id]?.short || String(id ?? '');
}

const stacksOf = (list) => (Array.isArray(list) ? list.filter((s) => s && s.id && num(s.qty, 1) > 0) : []);
const countOf = (list) => stacksOf(list).reduce((a, s) => a + num(s.qty, 1), 0);

/** The job's output as { id, qty } (the factory may store the stack or just the id). */
function jobOut(job) {
  const o = job?.out;
  if (!o) return null;
  if (typeof o === 'string') return { id: o, qty: 1 };
  return o.id ? { id: o.id, qty: num(o.qty, 1) } : null;
}

/** Best guess at what went in, for the job row: explicit field, else derived from the output. */
function jobIn(job, machine) {
  const explicit = job?.input?.id || job?.in?.id || (typeof job?.in === 'string' ? job.in : null) || job?.from;
  if (explicit) return explicit;
  const out = jobOut(job);
  if (out) {
    const art = ARTISAN[out.id];
    if (art) return CROPS[art.from]?.produce || art.from;
    if (out.id === 'copper_bar') return 'copper_ore';
    const crop = Object.values(CROPS).find((c) => c.seed === out.id);
    if (crop) return crop.produce;
  }
  return stacksOf(machine?.input)[0]?.id || null;
}

export class MachineScene {
  /** key: the machine's factory key ('x,y'; an object id ending in 'x,y' also works). */
  constructor(game, world, key) {
    this.game = game;
    this.world = world;
    this.key = key;
    this.opaque = false;
    this.mode = 'main'; // 'main' | 'insert'
    this.btn = 0;
    this.pickSel = 0;
    this.pickScroll = 0;
    this.t = 0;
    this.rects = {};
  }

  // ---- data ------------------------------------------------------------------
  machine() {
    const w = this.world;
    const m = /(-?\d+),(-?\d+)$/.exec(String(this.key ?? ''));
    if (m && typeof w?.machineAt === 'function') {
      const s = w.machineAt(Number(m[1]), Number(m[2]));
      if (s) return s;
    }
    return w?.factory?.machines?.[this.key] || null;
  }

  status() {
    const s = typeof this.world?.industryStatus === 'function' ? this.world.industryStatus() : null;
    return s && typeof s === 'object' ? s : null;
  }

  /** true / false / null (unknown). */
  powered(m) {
    if (typeof m?.powered === 'boolean') return m.powered;
    if (typeof m?.active === 'boolean') return m.active;
    const s = this.status();
    return typeof s?.powered === 'boolean' ? s.powered : null;
  }

  type(m) {
    return m?.type || null;
  }

  toast(msg) {
    if (msg) this.game.toast?.(msg);
  }

  command(cmd, arg) {
    const w = this.world;
    const res = typeof w?.machineCommand === 'function'
      ? w.machineCommand(this.key, cmd, arg) || { ok: false, msg: 'No response.' }
      : { ok: false, msg: 'Machine offline' };
    this.toast(res.msg || (res.ok ? 'Done.' : 'That did not work.'));
    return res;
  }

  buttons(m) {
    const ins = countOf(m?.input);
    const outs = countOf(m?.output);
    const list = BUTTONS.map((b) => ({ ...b, dim: (b.key === 'collect' && !outs) || (b.key === 'takeInput' && !ins) }));
    if (m && condOf(m) < 1 && kitCount(this.world) > 0) list.push({ key: 'repair', label: 'Repair (1 kit)' });
    return list;
  }

  /** Bag stacks this machine accepts: { slot, stack }. */
  pickList() {
    const type = this.type(this.machine());
    const slots = this.world?.inventory?.slots;
    if (!type || !Array.isArray(slots)) return [];
    const out = [];
    slots.forEach((s, i) => {
      if (s && s.id && recipeFor(type, s.id) !== null) out.push({ slot: i, stack: s });
    });
    return out;
  }

  press(key) {
    if (key === 'insert') {
      this.mode = 'insert';
      this.pickSel = 0;
      this.pickScroll = 0;
    } else if (key === 'collect') this.command('collect');
    else if (key === 'takeInput') this.command('takeInput');
    else if (key === 'repair') this.command('repair');
  }

  pick(entry) {
    if (!entry) {
      this.mode = 'main';
      return;
    }
    const res = this.command('insert', entry.slot);
    if (res?.ok || !this.pickList().length) this.mode = 'main';
  }

  // ---- input -------------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    const m = input.mouse || {};
    const hit = (r) => r && pointInRect(m.x, m.y, r);

    if (input.pressed('cancel') || input.pressed('pause')) {
      if (this.mode !== 'main') this.mode = 'main';
      else closeScene(this.game, this);
      return;
    }
    if (m.clicked && hit(this.rects.close)) {
      closeScene(this.game, this);
      return;
    }
    if (this.mode === 'insert') return this.updatePicker(input, m, hit);

    const mach = this.machine();
    if (!mach) {
      if (input.confirmPressed()) closeScene(this.game, this);
      return;
    }
    const btns = this.buttons(mach);
    this.btn = Math.max(0, Math.min(btns.length - 1, this.btn));
    if (input.nav('left') || input.nav('up')) this.btn = (this.btn + btns.length - 1) % btns.length;
    if (input.nav('right') || input.nav('down')) this.btn = (this.btn + 1) % btns.length;
    if (m.moved || m.clicked) for (const b of this.rects.btns || []) if (hit(b)) this.btn = b.idx;
    if (m.clicked) {
      const b = (this.rects.btns || []).find((bb) => hit(bb));
      if (b) {
        this.btn = b.idx;
        this.press(btns[b.idx]?.key);
        return;
      }
    }
    if (input.confirmPressed()) this.press(btns[this.btn]?.key);
  }

  updatePicker(input, m, hit) {
    const list = this.pickList();
    const n = list.length + 1; // + Back
    this.pickSel = Math.max(0, Math.min(n - 1, this.pickSel));
    if (input.nav('up')) this.pickSel = (this.pickSel + n - 1) % n;
    if (input.nav('down')) this.pickSel = (this.pickSel + 1) % n;
    if (m.wheel) this.pickScroll = Math.max(0, this.pickScroll + Math.sign(m.wheel));
    if (m.moved || m.clicked) for (const rr of this.rects.pickRows || []) if (hit(rr)) this.pickSel = rr.idx;
    if (m.clicked) {
      const rr = (this.rects.pickRows || []).find((x) => hit(x));
      if (rr) return this.pick(list[rr.idx] || null);
    }
    if (input.confirmPressed()) this.pick(list[this.pickSel] || null);
  }

  // ---- render --------------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in

    const PW = Math.min(g.width - 8, 330);
    const PH = Math.min(g.height - 22, 214);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(2, Math.round((g.height - 16 - PH) / 2));
    drawPanel(ctx, x, y, PW, PH, 'wood');
    this.rects = {};

    const mach = this.machine();
    const type = this.type(mach);
    const spec = INDUSTRY[type] || {};

    // header: icon, name, close
    const close = { x: x + PW - 20, y: y + 6, w: 13, h: 13 };
    this.rects.close = close;
    drawPanel(ctx, close.x, close.y, close.w, close.h, 'paper');
    drawText(ctx, 'x', close.x + 4, close.y + 3, { color: P.frame });
    if (type) drawItemIcon(ctx, type, x + 7, y + 5);
    const tx = x + (type ? 26 : 9);
    drawText(ctx, truncate(spec.name || 'Ironwheel Industrial', close.x - 6 - tx), tx, y + 9, { color: P.frame });

    const ix = x + 9;
    const iw = PW - 18;
    const iy = y + 24;
    const ih = y + PH - 7 - iy;

    if (!mach) {
      drawPanel(ctx, ix, iy, iw, ih, 'slot');
      wrap('This machine is offline. It may have been picked up, or the factory has not started yet.', iw - 16)
        .forEach((l, i) => drawText(ctx, l, ix + 8, iy + 8 + i * LINE_HEIGHT, { color: P.textSoft }));
    } else if (this.mode === 'insert') this.drawPicker(ctx, ix, iy, iw, ih, type);
    else this.drawDetail(ctx, ix, iy, iw, ih, mach, type, spec);

    if (g.top === this) drawHintBar(ctx, g, this.hints(!!mach), { mouse: null });
    panelOutro(ctx);
  }

  hints(any) {
    if (this.mode !== 'main') return [['up', 'Choose'], ['interact', 'Insert'], ['cancel', 'Back']];
    if (!any) return [['cancel', 'Close']];
    return [['left', 'Button'], ['interact', 'OK'], ['cancel', 'Close']];
  }

  drawDetail(ctx, x, y, w, h, m, type, spec) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const px = x + 6;
    const pw = w - 12;
    let py = y + 5;

    // power + load
    const pow = this.powered(m);
    const job = m.job || null;
    const outCount = countOf(m.output);
    const full = outCount >= MACHINE_OUTPUT_CAP;
    let state;
    let color;
    if (pow === false) [state, color] = ['No power', BAD];
    else if (job && full) [state, color] = ['Output full', AMBER];
    else if (job) [state, color] = ['Running', GOOD];
    else if (full) [state, color] = ['Output full', AMBER];
    else [state, color] = ['Idle', P.textSoft];
    const blink = pow === false && Math.floor(this.t * 3) % 2 === 0;
    drawText(ctx, state, px, py, { color: blink ? P.textSoft : color });
    const kw = Number.isFinite(spec.loadKW) ? `${spec.loadKW} kW while running` : '';
    if (kw) drawText(ctx, kw, px + pw, py, { color: P.textSoft, align: 'right' });
    py += LINE_HEIGHT + 1;

    // condition (T7 wear)
    const cond = condOf(m);
    const cpct = Math.round(cond * 100);
    const worn = cond < 0.5;
    drawText(ctx, 'Condition', px, py, { color: P.textSoft });
    const cx = px + measure('Condition') + 6;
    const clabel = `${cpct}%${worn ? ' - working slower' : ''}`;
    const cbw = Math.max(16, Math.min(60, pw - (cx - px) - measure(clabel) - 8));
    drawPanel(ctx, cx, py, cbw, 9, 'slot');
    ctx.fillStyle = worn ? AMBER : cond < 0.8 ? P.textSoft : GOOD;
    ctx.fillRect(cx + 2, py + 2, Math.max(0, Math.round((cbw - 4) * cond)), 5);
    drawText(ctx, clabel, cx + cbw + 6, py, { color: worn ? AMBER : P.text });
    py += LINE_HEIGHT + 1;

    // accepts
    const acc = ACCEPTS[type] || 'Nothing';
    drawText(ctx, 'Accepts', px, py, { color: P.textSoft });
    const ax = px + measure('Accepts') + 6;
    const accLines = wrap(acc, pw - (ax - px)).slice(0, 2);
    accLines.forEach((l, i) => drawText(ctx, truncate(l, pw - (ax - px)), ax, py + i * LINE_HEIGHT, { color: P.text }));
    py += LINE_HEIGHT * accLines.length + 3;

    // job block
    const jh = 38;
    drawPanel(ctx, px, py, pw, jh, 'slot');
    this.drawJob(ctx, px + 4, py + 3, pw - 8, m, job, pow, full);
    py += jh + 4;

    // buffers
    py = this.drawBuffer(ctx, 'Input', m.input, MACHINE_INPUT_CAP, px, pw, py);
    py = this.drawBuffer(ctx, 'Output', m.output, MACHINE_OUTPUT_CAP, px, pw, py);

    this.drawButtons(ctx, x, y, w, h, pw, m);
  }

  drawJob(ctx, x, y, w, m, job, pow, full) {
    const out = jobOut(job);
    if (!job || !out) {
      let msg = 'Waiting for something to work on.';
      if (full) msg = 'Output full - collect it to keep going.';
      else if (pow === false) msg = 'No power - check the farm grid.';
      else if (countOf(m.input)) msg = m.type === 'dehydrator' ? 'Needs 5 of the same crop to start.' : m.type === 'arc_furnace' ? 'Needs 5 copper ore to start.' : 'Starting soon.';
      wrap(msg, w - 4).slice(0, 3).forEach((l, i) => drawText(ctx, l, x + 2, y + 4 + i * LINE_HEIGHT, { color: P.textSoft }));
      return;
    }
    const inId = jobIn(job, m);
    let ax = x;
    if (inId) {
      drawItemIcon(ctx, inId, ax, y);
      ax += 18;
      ctx.fillStyle = P.textSoft;
      ctx.fillRect(ax, y + 7, 7, 2);
      ctx.fillRect(ax + 5, y + 5, 1, 6);
      ctx.fillRect(ax + 6, y + 6, 1, 4);
      ax += 11;
    }
    drawItemIcon(ctx, out.id, ax, y, { qty: out.qty });
    ax += 20;
    drawText(ctx, truncate(itemName(out.id), x + w - ax), ax, y + 4, { color: P.text });

    const total = Math.max(1, num(job.total, 1));
    const left = Math.max(0, num(job.left));
    const pct = Math.max(0, Math.min(1, 1 - left / total));
    const label = pow === false ? 'paused' : full ? 'held' : `${formatDuration(left)} left`;
    const by = y + 20;
    const bw = Math.max(20, w - measure(label) - 6);
    drawPanel(ctx, x, by, bw, 11, 'paper');
    ctx.fillStyle = pow === false ? BAD : full ? AMBER : GOOD;
    ctx.fillRect(x + 2, by + 2, Math.max(0, Math.round((bw - 4) * pct)), 7);
    drawText(ctx, label, x + w, by + 2, { color: pow === false ? BAD : P.textSoft, align: 'right' });
  }

  /** A row of item slots with a count. Returns the next y. */
  drawBuffer(ctx, label, list, cap, px, pw, py) {
    const stacks = stacksOf(list);
    const count = `${countOf(list)}/${cap}`;
    const lw = Math.max(measure('Output'), measure('Input'));
    drawText(ctx, label, px, py + 4, { color: P.textSoft });
    drawText(ctx, count, px + pw, py + 4, { color: countOf(list) >= cap ? AMBER : P.text, align: 'right' });
    const hx = px + lw + 6;
    const room = pw - (hx - px) - measure(`${cap}/${cap}`) - 6;
    const fit = Math.max(1, Math.floor((room + 2) / 20));
    for (let i = 0; i < fit; i++) {
      const sx = hx + i * 20;
      drawPanel(ctx, sx, py, 18, 18, 'slot');
      const s = stacks[i];
      if (!s) continue;
      if (i === fit - 1 && stacks.length > fit) {
        drawText(ctx, `+${stacks.length - fit + 1}`, sx + 9, py + 5, { color: P.text, align: 'center' });
        continue;
      }
      drawItemIcon(ctx, s.id, sx + 1, py + 1, { quality: s.quality || 0, qty: num(s.qty, 1) });
    }
    return py + 21;
  }

  drawButtons(ctx, x, y, w, h, pw, m) {
    const btns = this.buttons(m);
    this.btn = Math.max(0, Math.min(btns.length - 1, this.btn));
    const rows = [];
    let line = [];
    let lw = 0;
    for (let i = 0; i < btns.length; i++) {
      const bw2 = measure(btns[i].label) + 12;
      if (line.length && lw + bw2 > pw) {
        rows.push(line);
        line = [];
        lw = 0;
      }
      line.push({ i, bw: bw2 });
      lw += bw2 + 3;
    }
    if (line.length) rows.push(line);
    this.rects.btns = [];
    let by = y + h - 6 - rows.length * 17 + 3;
    for (const rowB of rows) {
      const total = rowB.reduce((a, b) => a + b.bw, 0) + (rowB.length - 1) * 3;
      let bx2 = x + Math.round((w - total) / 2);
      for (const { i, bw: bw2 } of rowB) {
        const b = btns[i];
        const rect = { x: bx2, y: by, w: bw2, h: 14, idx: i };
        this.rects.btns.push(rect);
        drawPanel(ctx, rect.x, rect.y, rect.w, rect.h, i === this.btn ? 'select' : 'slot');
        drawText(ctx, b.label, rect.x + Math.round(bw2 / 2), rect.y + 3, { color: b.dim ? P.textSoft : P.text, align: 'center' });
        bx2 += bw2 + 3;
      }
      by += 17;
    }
  }

  drawPicker(ctx, x, y, w, h, type) {
    drawPanel(ctx, x, y, w, h, 'paper');
    const short = INDUSTRY[type]?.short || 'the machine';
    const need = type === 'dehydrator' || type === 'arc_furnace' ? ' (5 per batch)' : '';
    drawText(ctx, truncate(`Insert into ${short}${need}`, w - 12), x + 6, y + 5, { color: P.text });
    const list = this.pickList();
    const ly = y + 18;
    const lh = h - 22;
    const visible = Math.max(1, Math.floor(lh / ROW_H));
    const n = list.length + 1;
    if (this.pickSel < this.pickScroll) this.pickScroll = this.pickSel;
    if (this.pickSel >= this.pickScroll + visible) this.pickScroll = this.pickSel - visible + 1;
    this.pickScroll = Math.max(0, Math.min(this.pickScroll, Math.max(0, n - visible)));
    this.rects.pickRows = [];
    if (!list.length) {
      const msg = `Nothing in your bag this machine takes. It accepts: ${ACCEPTS[type] || 'nothing'}.`;
      wrap(msg, w - 16).forEach((l, i) => drawText(ctx, l, x + 8, ly + 22 + i * LINE_HEIGHT, { color: P.textSoft }));
    }
    for (let k = 0; k < visible && this.pickScroll + k < n; k++) {
      const idx = this.pickScroll + k;
      const ry = ly + k * ROW_H;
      const row = { x: x + 3, y: ry, w: w - 6, h: ROW_H - 1, idx };
      this.rects.pickRows.push(row);
      if (idx === this.pickSel) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      const e = list[idx];
      if (!e) {
        drawText(ctx, 'Back', row.x + 20, ry + 5, { color: P.textSoft });
        continue;
      }
      const rec = recipeFor(type, e.stack.id);
      const qty = num(e.stack.qty, 1);
      drawItemIcon(ctx, e.stack.id, row.x + 1, ry, { quality: e.stack.quality || 0 });
      const right = `x${qty}`;
      const short5 = rec && rec.need > 1 && qty < rec.need;
      const note = short5 ? `  need ${rec.need}` : '';
      const rw = measure(right + note);
      drawText(ctx, truncate(itemName(e.stack.id), row.w - rw - 30), row.x + 20, ry + 5, { color: P.text });
      drawText(ctx, right, row.x + row.w - 4 - measure(note), ry + 5, { color: P.textSoft, align: 'right' });
      if (note) drawText(ctx, note, row.x + row.w - 4, ry + 5, { color: AMBER, align: 'right' });
    }
  }
}
