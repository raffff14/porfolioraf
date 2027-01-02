// Farm robots: task picking, A* movement, batteries, charging, watering / harvesting / hauling / planting.
// Pure logic, stepped once per game minute by World with a context object describing the farm:
//   ctx = { map, farming, mapId, docks: Map(key → {x, y, powered}), crates: [{ key, x, y, fw, fh, inv }],
//           bin: { x, y, fw, fh } | null, ship(stack), tillable(x, y), seasonKey, rng, chargeFrac, crops }
import { wearEff } from '../data/research.js';
import { ROBOTS, ROBOT_DEVICES, UPGRADES, LOW_BATTERY, RESUME_BATTERY, DOCK_CAPACITY, PAD_CAPACITY } from '../data/robots.js';
import { findPath, walkable } from './Pathfinding.js';
import { TILE } from '../core/util.js';

const STAT_KEYS = ['watered', 'harvested', 'shipped', 'planted', 'spread', 'surveyed', 'delivered', 'explored', 'kwh'];
const blankStats = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
const feet = (t) => ({ x: t.x * TILE + 8, y: t.y * TILE + 12 });
const DIR_OF = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
const count = (hopper) => hopper.reduce((n, s) => n + s.qty, 0);

export function dockKey(x, y) {
  return `${x},${y}`;
}

/** Tile a robot parks on: directly below its dock; drones land on the pad itself. */
export function parkTile(dockKeyStr, flying = false) {
  const [x, y] = dockKeyStr.split(',').map(Number);
  return flying ? { x, y } : { x, y: y + 1 };
}

/** Straight flight line between tiles (one point per tile step, diagonals allowed). */
export function flightLine(a, b) {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  const out = [];
  for (let i = 0; i <= n; i++) out.push({ x: Math.round(a.x + ((b.x - a.x) * i) / (n || 1)), y: Math.round(a.y + ((b.y - a.y) * i) / (n || 1)) });
  return out;
}

export class Robot {
  constructor(s) {
    const def = ROBOTS[s.type];
    this.id = s.id;
    this.type = s.type;
    this.kind = def.kind;
    this.def = def;
    this.dockId = s.dockId;
    this.name = s.name || def.short;
    this.tx = s.tx;
    this.ty = s.ty;
    this.dir = s.dir || 'down';
    this.enabled = s.enabled !== false;
    this.upgrades = { battery: false, motor: false, range: false, ...(s.upgrades || {}) };
    this.battery = Number.isFinite(s.battery) ? Math.max(0, Math.min(this.capacity, s.battery)) : this.capacity;
    this.water = Number.isFinite(s.water) ? s.water : def.tank || 0;
    this.hopper = Array.isArray(s.hopper) ? s.hopper.filter((h) => h && h.id && h.qty > 0).map((h) => ({ id: h.id, qty: h.qty, quality: h.quality || 0 })) : [];
    this.stats = { today: { ...blankStats(), ...(s.stats?.today || {}) }, total: { ...blankStats(), ...(s.stats?.total || {}) } };
    this.cond = Number.isFinite(s.cond) ? Math.max(0, Math.min(1, s.cond)) : 1; // T7 wear
    this.mods = null; // T7 research effects, set by the fleet each minute
    this.flying = !!def.flying;
    this.alt = 0;
    this.away = !!s.away;
    this.mission = s.mission ? { ...s.mission } : null;
    this.surveyNow = false;
    this.state = this.away ? 'away' : this.enabled ? 'idle' : 'paused';
    this.task = null;
    this.path = null;
    this.pathPos = 0;
    this.actionLeft = 0;
    this.action = null;
    this.wantRun = false;
    this.skip = new Set();
    this.note = '';
    this.charging = false;
    // render interpolation
    this.seg = null; // { path, from, to } for the current minute
    this.x = this.tx * TILE + 8;
    this.y = this.ty * TILE + 12;
    this.moving = false;
  }

  get capacity() {
    return this.def.batteryKWh * (this.upgrades.battery ? UPGRADES.robot_battery.mult : 1);
  }

  get speed() {
    return this.def.speed * (this.upgrades.motor ? UPGRADES.robot_motor.mult : 1) * wearEff(this.cond);
  }

  get radius() {
    return this.def.radius + (this.upgrades.range ? UPGRADES.robot_range.add : 0) + (this.def.radius > 0 ? this.mods?.rangeAdd || 0 : 0);
  }

  get carrying() {
    return count(this.hopper);
  }

  get soc() {
    return this.capacity > 0 ? this.battery / this.capacity : 0;
  }

  get home() {
    return parkTile(this.dockId, this.flying);
  }

  atHome() {
    const h = this.home;
    return this.tx === h.x && this.ty === h.y;
  }

  inReach(x, y) {
    const [dx, dy] = this.dockId.split(',').map(Number);
    return Math.max(Math.abs(x - dx), Math.abs(y - dy)) <= this.radius;
  }

  use(kwh) {
    kwh *= this.mods?.robotEnergyMult ?? 1;
    this.battery = Math.max(0, this.battery - kwh);
    this.stats.today.kwh += kwh;
    this.stats.total.kwh += kwh;
  }

  stat(k, n = 1) {
    this.stats.today[k] += n;
    this.stats.total[k] += n;
  }

  serialize() {
    return {
      id: this.id, type: this.type, dockId: this.dockId, name: this.name, tx: this.tx, ty: this.ty, dir: this.dir,
      enabled: this.enabled, upgrades: { ...this.upgrades }, battery: Math.round(this.battery * 10000) / 10000,
      water: this.water, hopper: this.hopper.map((h) => ({ ...h })), stats: JSON.parse(JSON.stringify(this.stats)),
      cond: this.cond,
      away: this.away, mission: this.mission ? { ...this.mission } : null,
    };
  }
}

/** Walkable tile next to an object footprint, nearest to (fx, fy). */
function standNear(map, obj, fx, fy) {
  let best = null;
  for (let y = obj.y - 1; y <= obj.y + (obj.fh || 1); y++) {
    for (let x = obj.x - 1; x <= obj.x + (obj.fw || 1); x++) {
      const inside = x >= obj.x && x < obj.x + (obj.fw || 1) && y >= obj.y && y < obj.y + (obj.fh || 1);
      const diag = (x < obj.x || x >= obj.x + (obj.fw || 1)) && (y < obj.y || y >= obj.y + (obj.fh || 1));
      if (inside || diag || !walkable(map, x, y)) continue;
      const d = Math.abs(x - fx) + Math.abs(y - fy);
      if (!best || d < best.d) best = { x, y, d };
    }
  }
  return best;
}

export class RobotFleet {
  constructor(state = {}) {
    this.nextId = Number.isFinite(state.nextId) ? state.nextId : 1;
    this.list = (Array.isArray(state.robots) ? state.robots : []).filter((r) => r && ROBOTS[r.type]).map((r) => new Robot(r));
    for (const r of this.list) this.nextId = Math.max(this.nextId, (parseInt(String(r.id).slice(1), 10) || 0) + 1);
  }

  get(id) {
    return this.list.find((r) => r.id === id) || null;
  }

  onDock(key) {
    return this.list.filter((r) => r.dockId === key);
  }

  /** Add a robot at a tile, assigned to a dock. Returns the robot or null when the dock is full. */
  add(type, key, tx, ty) {
    if (!ROBOTS[type] || this.onDock(key).length >= (ROBOTS[type].flying ? PAD_CAPACITY : DOCK_CAPACITY)) return null;
    const n = this.list.filter((r) => r.type === type).length + 1;
    const r = new Robot({ id: `r${this.nextId++}`, type, dockId: key, tx, ty, name: `${ROBOTS[type].short} ${n}` });
    this.list.push(r);
    return r;
  }

  remove(id) {
    this.list = this.list.filter((r) => r.id !== id);
  }

  newDay() {
    for (const r of this.list) {
      r.stats.today = blankStats();
      r.skip.clear();
      if (r.task && r.state !== 'working') this.drop(r);
    }
  }

  /** kW the fleet wants from the farm bus this minute. */
  chargeDemandKW(ctx) {
    for (const r of this.list) r.mods = ctx.mods || null;
    let kw = 0;
    for (const r of this.list) {
      const d = ctx.docks.get(r.dockId);
      if (r.atHome() && !r.path && !r.away && r.state !== 'working' && d?.powered && r.battery < r.capacity - 1e-9) kw += (d.chargeKW || ROBOT_DEVICES.charging_dock.chargeKW) * (ctx.mods?.chargeMult ?? 1);
    }
    return kw;
  }

  drop(r) {
    r.task = null;
    r.path = null;
    r.pathPos = 0;
    r.actionLeft = 0;
    r.action = null;
  }

  go(r, target, task, map) {
    const path = r.flying ? flightLine({ x: r.tx, y: r.ty }, target) : findPath(map, { x: r.tx, y: r.ty }, target);
    if (!path) return false;
    r.task = task;
    r.path = path;
    r.pathPos = 0;
    r.state = task?.kind === 'home' ? 'returning' : 'moving';
    return true;
  }

  goHome(r, ctx, note) {
    if (r.atHome()) {
      r.task = null;
      r.state = 'idle';
      return true;
    }
    r.note = note;
    return this.go(r, r.home, { kind: 'home' }, ctx.map);
  }

  /** Candidate work for an idle robot, nearest first. */
  candidates(r, ctx, reserved) {
    const out = [];
    const ok = (x, y) => r.inReach(x, y) && !reserved.has(`${x},${y}`) && !r.skip.has(`${x},${y}`);
    const soil = ctx.farming.soilIn(ctx.mapId);
    if (r.kind === 'water' && r.water > 0) {
      for (const { x, y, soil: s } of soil) if (s.crop && !s.crop.dead && !s.watered && ok(x, y)) out.push({ kind: 'water', x, y, stand: { x, y } });
    } else if (r.kind === 'harvest') {
      if (r.carrying < r.def.hopper) for (const { x, y, soil: s } of soil) if (s.crop?.ready && !s.crop.dead && ok(x, y)) out.push({ kind: 'harvest', x, y, stand: { x, y } });
      if (!out.length && r.carrying > 0) this.crateTasks(r, ctx, 'unload', (c) => c.inv.canAdd(r.hopper[0].id, 1, r.hopper[0].quality), out);
    } else if (r.kind === 'haul') {
      if (r.carrying > 0 && ctx.bin) {
        const st = standNear(ctx.map, ctx.bin, r.tx, r.ty);
        if (st) out.push({ kind: 'ship', x: ctx.bin.x, y: ctx.bin.y, stand: st });
      } else if (r.wantRun) this.crateTasks(r, ctx, 'load', (c) => c.inv.slots.some(Boolean), out);
    } else if (r.kind === 'spread') {
      const bag = r.hopper.find((h) => ctx.fertLevel(h.id) > 0);
      if (bag) {
        const lvl = ctx.fertLevel(bag.id);
        for (const { x, y, soil: s } of soil) if (!s.crop && (s.fert || 0) < lvl && ok(x, y)) out.push({ kind: 'spread', x, y, stand: { x, y } });
      }
    } else if (r.kind === 'survey') {
      if (r.surveyNow || (ctx.minutes % 1440 === r.def.surveyAt && r.lastSurveyDay !== ctx.day)) {
        r.surveyNow = false;
        r.lastSurveyDay = ctx.day;
        out.push({ kind: 'scan', x: r.home.x, y: r.home.y, stand: r.home, survey: true });
      }
    } else if (r.kind === 'deliver' || r.kind === 'explore') {
      const m = r.mission;
      const [h0, h1] = r.def.hours || [0, 9999];
      const t = ctx.minutes % 1440;
      if (m && !m.started && t >= h0 && t < h1) {
        const exit = ctx.exits[m.kind === 'deliver' ? 'village' : 'wild'];
        out.push({ kind: 'depart', x: exit.x, y: exit.y, stand: exit });
      }
    } else if (r.kind === 'plant') {
      const [h0, h1] = r.def.hours;
      const t = ctx.minutes % 1440;
      if (t < h0 || t >= h1) return out;
      for (const { x, y, soil: s } of soil) if (s.crop?.dead && ok(x, y)) out.push({ kind: 'clear', x, y, stand: { x, y } });
      const seed = this.plantableSeed(r, ctx);
      if (seed) {
        for (const { x, y, soil: s } of soil) if (!s.crop && ok(x, y)) out.push({ kind: 'plant', x, y, stand: { x, y } });
        if (!out.some((c) => c.kind === 'plant')) {
          const [dx, dy] = r.dockId.split(',').map(Number);
          for (let y = dy - r.radius; y <= dy + r.radius; y++) {
            for (let x = dx - r.radius; x <= dx + r.radius; x++) if (ok(x, y) && ctx.tillable(x, y)) out.push({ kind: 'till', x, y, stand: { x, y } });
          }
        }
      }
    }
    const d = (c) => Math.abs(c.stand.x - r.tx) + Math.abs(c.stand.y - r.ty);
    return out.sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x);
  }

  crateTasks(r, ctx, kind, filter, out) {
    for (const c of ctx.crates) {
      if (!r.inReach(c.x, c.y) || !filter(c)) continue;
      const st = standNear(ctx.map, c, r.tx, r.ty);
      if (st) out.push({ kind, x: c.x, y: c.y, crate: c.key, stand: st });
    }
  }

  plantableSeed(r, ctx) {
    return r.hopper.find((h) => ctx.crops[h.cropId || ctx.seedCrop(h.id)]?.seasons.includes(ctx.seasonKey)) || null;
  }

  /** Inspection flight: a loop over the corners of its area, back to the pad. */
  surveyFlight(r, ctx, task) {
    const [dx, dy] = r.dockId.split(',').map(Number);
    const R = r.radius;
    const clamp = (p) => ({ x: Math.max(0, Math.min(ctx.map.w - 1, p.x)), y: Math.max(0, Math.min(ctx.map.h - 1, p.y)) });
    const pts = [{ x: r.tx, y: r.ty }, clamp({ x: dx - R, y: dy - R }), clamp({ x: dx + R, y: dy - R }), clamp({ x: dx + R, y: dy + R }), clamp({ x: dx - R, y: dy + R }), r.home];
    const path = [];
    for (let i = 1; i < pts.length; i++) path.push(...flightLine(pts[i - 1], pts[i]).slice(i === 1 ? 0 : 1));
    r.task = task;
    r.path = path;
    r.pathPos = 0;
    r.state = 'moving';
    r.note = 'Surveying the farm';
  }

  /** Apply a finished action. */
  finish(r, ctx) {
    const t = r.task;
    const def = r.def;
    r.use(def.actionKWh);
    if (t.kind === 'water') {
      if (ctx.farming.water(ctx.mapId, t.x, t.y)) {
        r.water -= 1;
        r.stat('watered');
      }
    } else if (t.kind === 'harvest') {
      const res = ctx.farming.harvest(ctx.mapId, t.x, t.y, ctx.rng);
      if (res) {
        const same = r.hopper.find((h) => h.id === res.item && h.quality === res.quality);
        if (same) same.qty += res.qty;
        else r.hopper.push({ id: res.item, qty: res.qty, quality: res.quality });
        r.stat('harvested', res.qty);
      }
    } else if (t.kind === 'unload') {
      const c = ctx.crates.find((k) => k.key === t.crate);
      if (c) {
        for (const h of r.hopper) h.qty = c.inv.add(h.id, h.qty, h.quality);
        r.hopper = r.hopper.filter((h) => h.qty > 0);
      }
    } else if (t.kind === 'load') {
      const c = ctx.crates.find((k) => k.key === t.crate);
      if (c) {
        for (let i = 0; i < c.inv.slots.length && r.carrying < def.hopper; i++) {
          const s = c.inv.slots[i];
          if (!s) continue;
          const taken = c.inv.take(i, Math.min(s.qty, def.hopper - r.carrying));
          if (taken) r.hopper.push({ id: taken.id, qty: taken.qty, quality: taken.quality || 0 });
        }
      }
    } else if (t.kind === 'ship') {
      for (const h of r.hopper) {
        ctx.ship({ id: h.id, qty: h.qty, quality: h.quality });
        r.stat('shipped', h.qty);
      }
      r.hopper = [];
    } else if (t.kind === 'spread') {
      const bag = r.hopper.find((h) => ctx.fertLevel(h.id) > 0);
      if (bag && ctx.farming.fertilize(ctx.mapId, t.x, t.y, ctx.fertLevel(bag.id))) {
        bag.qty -= 1;
        r.hopper = r.hopper.filter((h) => h.qty > 0);
        r.stat('spread');
      }
    } else if (t.kind === 'scan') {
      ctx.onSurvey?.(r);
      r.stat('surveyed');
    } else if (t.kind === 'depart') {
      const m = r.mission;
      const site = m.kind === 'explore' ? ctx.sites[m.target] : null;
      r.use(m.kind === 'explore' ? site.kwh : r.def.tripKWh);
      m.started = true;
      m.left = m.kind === 'explore' ? site.minutes : r.def.tripMinutes;
      m.total = m.left;
      r.away = true;
      this.drop(r);
      r.state = 'away';
      r.note = m.kind === 'explore' ? `Exploring ${site.name}` : 'Delivering a gift';
      return;
    } else if (t.kind === 'clear') {
      const s = ctx.farming.soilAt(ctx.mapId, t.x, t.y);
      if (s?.crop?.dead) ctx.farming.clear(ctx.mapId, t.x, t.y);
    } else if (t.kind === 'till' || t.kind === 'plant') {
      if (t.kind === 'till' && ctx.tillable(t.x, t.y)) ctx.farming.till(ctx.mapId, t.x, t.y);
      const seed = this.plantableSeed(r, ctx);
      if (seed && ctx.farming.plant(ctx.mapId, t.x, t.y, ctx.seedCrop(seed.id), ctx.seasonKey).ok) {
        seed.qty -= 1;
        r.hopper = r.hopper.filter((h) => h.qty > 0);
        r.stat('planted');
      }
    }
    this.drop(r);
    r.state = 'idle';
  }

  /** Advance one game minute. t = clock minutes. */
  step(t, ctx) {
    ctx.minutes = t;
    for (const r of this.list) r.mods = ctx.mods || null;
    const reserved = new Set(this.list.filter((r) => r.task && r.task.kind !== 'home').map((r) => `${r.task.x},${r.task.y}`));
    for (const r of this.list) {
      if (r.kind === 'haul' && (r.def.runs.includes(t % 1440) || ctx.crates.some((c) => r.inReach(c.x, c.y) && c.inv.slots.filter(Boolean).length >= c.inv.size / 2))) r.wantRun = true;
      this.stepRobot(r, ctx, reserved);
    }
  }

  stepRobot(r, ctx, reserved) {
    const startPath = r.path;
    const startPos = r.pathPos;
    const startTile = { x: r.tx, y: r.ty };
    r.action = null;
    r.charging = false;
    if (r.away) {
      this.stepAway(r, ctx);
      r.seg = null;
      r.moving = false;
      return;
    }
    let budget = r.speed;
    let guard = 6;
    while (budget > 1e-9 && guard-- > 0) {
      // power cut: crawl home on reserve (no energy) at 1 tile/min
      if (r.battery <= 1e-9 && r.state !== 'flat' && !r.atHome()) {
        this.drop(r);
        r.state = 'flat';
        r.note = 'Battery empty - crawling home';
        if (!this.go(r, r.home, { kind: 'home' }, ctx.map)) break;
        r.state = 'flat';
      }
      if (r.state === 'flat') budget = Math.min(budget, 1);

      if (r.path) {
        const remaining = r.path.length - 1 - r.pathPos;
        const step = Math.min(budget, remaining);
        if (r.state !== 'flat') r.use(step * r.def.moveKWh);
        r.pathPos += step;
        budget -= step;
        const i = Math.floor(r.pathPos + 1e-9);
        const cur = r.path[Math.min(i, r.path.length - 1)];
        const nxt = r.path[Math.min(i + 1, r.path.length - 1)];
        if (nxt.x !== cur.x || nxt.y !== cur.y) r.dir = DIR_OF(nxt.x - cur.x, nxt.y - cur.y);
        else if (i > 0) {
          const prev = r.path[i - 1];
          r.dir = DIR_OF(cur.x - prev.x, cur.y - prev.y);
        }
        r.tx = cur.x;
        r.ty = cur.y;
        if (r.pathPos < r.path.length - 1 - 1e-9) break;
        // arrived
        r.path = null;
        if (r.task?.kind === 'home' || r.state === 'flat') {
          r.task = null;
          r.state = r.soc < LOW_BATTERY ? 'charging' : 'idle';
          continue;
        }
        r.state = 'working';
        r.actionLeft = r.task.kind === 'till' ? 2 : 1;
        if (r.task.stand.x !== r.task.x || r.task.stand.y !== r.task.y) r.dir = DIR_OF(r.task.x - r.tx, r.task.y - r.ty);
        continue;
      }

      if (r.state === 'working') {
        r.action = { kind: r.task.kind, t: 0.5 };
        r.note = `${r.task.kind[0].toUpperCase()}${r.task.kind.slice(1)}ing ${r.task.x},${r.task.y}`.replace('Shiping', 'Shipping').replace('Ploting', 'Plotting');
        r.actionLeft -= 1;
        if (r.actionLeft <= 0) this.finish(r, ctx);
        break; // one action per minute
      }

      if (!r.enabled) {
        if (!r.atHome()) {
          if (!this.goHome(r, ctx, 'Going home to rest')) break;
          r.state = 'returning';
          continue;
        }
        r.state = 'paused';
        r.note = 'Paused';
        this.charge(r, ctx);
        break;
      }

      // at the dock: refill the tank; after a low-battery trip home, charge to 95% before working again
      if (r.atHome()) {
        if (r.kind === 'water') r.water = r.def.tank;
        if (r.state === 'charging') {
          if (r.soc < RESUME_BATTERY) {
            if (!this.charge(r, ctx)) r.note = ctx.docks.get(r.dockId)?.powered ? 'Waiting for power' : 'Dock has no power';
            break;
          }
          r.state = 'idle';
        }
      }

      if (r.soc < LOW_BATTERY) {
        if (r.atHome()) {
          r.state = 'charging';
          continue;
        }
        if (!this.goHome(r, ctx, 'Low battery')) break;
        continue;
      }
      if (r.kind === 'water' && r.water <= 0) {
        if (!this.goHome(r, ctx, 'Refilling tank')) break;
        continue;
      }
      let started = false;
      for (const c of this.candidates(r, ctx, reserved).slice(0, 6)) {
        if (c.survey) {
          this.surveyFlight(r, ctx, c);
          started = true;
          break;
        }
        if (this.go(r, c.stand, c, ctx.map)) {
          reserved.add(`${c.x},${c.y}`);
          r.note = `Heading to ${c.x},${c.y}`;
          started = true;
          break;
        }
        r.skip.add(`${c.x},${c.y}`); // unreachable today
      }
      if (started) continue;
      if (r.kind === 'haul') r.wantRun = false;
      if (!r.atHome()) {
        if (!this.goHome(r, ctx, 'Nothing to do')) break;
        continue;
      }
      r.state = 'idle';
      r.note = {
        water: 'All crops watered',
        harvest: 'Nothing ripe',
        haul: 'Crates empty',
        plant: r.hopper.length ? 'No room to plant' : 'Load seeds to plant',
        spread: r.hopper.length ? 'No bare soil to fertilize' : 'Load fertilizer to spread',
        survey: 'Next survey at 6:30 am',
        deliver: r.mission ? 'Waiting for delivery hours (8 am-8 pm)' : 'Ready to deliver a gift',
        explore: 'Ready to explore',
      }[r.kind] || 'Idle';
      if (r.battery < r.capacity - 1e-9 && ctx.docks.get(r.dockId)?.powered) this.charge(r, ctx);
      break;
    }
    // remember this minute's movement for smooth drawing
    r.seg = startPath && startPath === r.path ? { path: r.path, from: startPos, to: r.pathPos } : startPath && startPath !== r.path ? { path: startPath, from: startPos, to: startPath.length - 1 } : r.path ? { path: r.path, from: 0, to: r.pathPos } : null;
    r.moving = !!r.seg && r.seg.to > r.seg.from;
    if (!r.moving) r.seg = null;
    r.lastTile = startTile;
  }

  /** One minute off the farm: deliveries land halfway, explorers come back with loot. */
  stepAway(r, ctx) {
    const m = r.mission;
    r.state = 'away';
    m.left -= 1;
    if (m.kind === 'deliver' && !m.delivered && m.left <= m.total / 2) {
      m.delivered = true;
      ctx.onDeliver?.(r);
    }
    if (m.left > 0) {
      r.note = `${m.kind === 'explore' ? 'Exploring' : 'Delivering'} - back in ${m.left} min`;
      return;
    }
    if (m.kind === 'explore') {
      ctx.onExplore?.(r);
      r.stat('explored');
    }
    const exit = ctx.exits[m.kind === 'deliver' ? 'village' : 'wild'];
    r.away = false;
    r.mission = null;
    r.tx = exit.x;
    r.ty = exit.y;
    r.state = 'idle';
    this.go(r, r.home, { kind: 'home' }, ctx.map);
    r.note = 'Flying home';
  }

  /** Charge from the dock for one minute. Returns false when the dock gives no power. */
  charge(r, ctx) {
    const dock = ctx.docks.get(r.dockId);
    if (!dock?.powered || !(ctx.chargeFrac > 0) || r.battery >= r.capacity - 1e-9) return false;
    r.battery = Math.min(r.capacity, r.battery + (((dock.chargeKW || ROBOT_DEVICES.charging_dock.chargeKW) * (ctx.mods?.chargeMult ?? 1)) / 60) * ctx.chargeFrac);
    r.charging = true;
    if (r.enabled) r.note = `Charging ${Math.round(r.soc * 100)}%`;
    return true;
  }

  /** Update drawing positions for a fraction (0..1) of the current minute. */
  render(frac) {
    for (const r of this.list) {
      if (r.seg) {
        const p = r.seg.from + (r.seg.to - r.seg.from) * Math.max(0, Math.min(1, frac));
        const i = Math.floor(p);
        const a = r.seg.path[Math.min(i, r.seg.path.length - 1)];
        const b = r.seg.path[Math.min(i + 1, r.seg.path.length - 1)];
        const f = p - i;
        const pa = feet(a);
        r.x = pa.x + (b.x - a.x) * TILE * f;
        r.y = pa.y + (b.y - a.y) * TILE * f;
      } else {
        const p = feet({ x: r.tx, y: r.ty });
        r.x = p.x;
        r.y = p.y;
      }
      if (r.action) r.action.t = frac;
      if (r.flying) {
        const target = r.away ? 1 : r.atHome() && !r.path && !r.moving ? 0 : 1;
        r.alt += Math.max(-0.06, Math.min(0.06, target - r.alt));
      }
    }
  }

  serialize() {
    return { nextId: this.nextId, robots: this.list.map((r) => r.serialize()) };
  }

  static from(obj) {
    return new RobotFleet(obj || {});
  }
}
