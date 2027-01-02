// M5 combat: monsters (movement + behaviour), weapon hitboxes, damage. Pure logic: collision is passed in.
import { MONSTERS, WEAPONS, WEAPON_TYPES, MONSTERS_PER_FLOOR, bandFor } from '../data/mines.js';

const TILE = 16;
export const MONSTER_RADIUS = { hop: 6, flutter: 5, charge: 8, ambush: 7, phase: 6 };

export class Monster {
  constructor(id, type, x, y) {
    const d = MONSTERS[type];
    this.id = id;
    this.type = type;
    this.x = x;
    this.y = y;
    this.hp = d.hp;
    this.maxHp = d.hp;
    this.dir = 'down';
    this.state = d.behavior === 'ambush' ? 'disguised' : 'idle';
    this.t = 0.3 + (id % 7) * 0.13; // staggered first moves
    this.vx = 0; // knockback
    this.vy = 0;
    this.hurt = 0;
    this.deadT = 0;
    this.z = 0;
    this.phase = (id * 1.7) % 6.28;
    this.dash = null;
  }

  get def() {
    return MONSTERS[this.type];
  }

  get radius() {
    return MONSTER_RADIUS[this.def.behavior] || 6;
  }

  get alive() {
    return this.state !== 'dead';
  }

  face(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) this.dir = dx < 0 ? 'left' : 'right';
    else if (dy) this.dir = dy < 0 ? 'up' : 'down';
  }

  /**
   * ctx: { px, py (player feet), move(m, dx, dy) with collision, moveFree(m, dx, dy), rng }.
   * Returns true when the monster touches the player this frame.
   */
  update(dt, ctx) {
    if (this.hurt > 0) this.hurt = Math.max(0, this.hurt - dt);
    if (this.state === 'dead') {
      this.deadT += dt;
      return false;
    }
    const d = this.def;
    const dx = ctx.px - this.x;
    const dy = ctx.py - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const mv = d.behavior === 'phase' ? ctx.moveFree : ctx.move;
    // knockback first
    if (this.vx || this.vy) {
      ctx.move(this, this.vx * dt, this.vy * dt);
      const decay = Math.exp(-dt * 10);
      this.vx *= decay;
      this.vy *= decay;
      if (Math.abs(this.vx) + Math.abs(this.vy) < 4) this.vx = this.vy = 0;
    }
    this.t -= dt;
    switch (d.behavior) {
      case 'hop': {
        if (this.state === 'hop') {
          const k = 1 - Math.max(0, this.t) / 0.45;
          this.z = Math.sin(k * Math.PI) * 6;
          mv(this, this.dash.x * d.speed * 2.4 * dt, this.dash.y * d.speed * 2.4 * dt);
          if (this.t <= 0) {
            this.state = 'idle';
            this.z = 0;
            this.t = 0.5 + ctx.rng() * 0.7;
          }
        } else if (this.t <= 0) {
          const chase = dist < 8 * TILE;
          const a = ctx.rng() * Math.PI * 2;
          this.dash = chase ? { x: ux, y: uy } : { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 };
          this.face(this.dash.x, this.dash.y);
          this.state = 'hop';
          this.t = 0.45;
        }
        break;
      }
      case 'flutter':
      case 'phase': {
        this.phase += dt * 5;
        const chase = dist < 9 * TILE || d.behavior === 'phase';
        const wx = -uy * Math.sin(this.phase) * 0.9;
        const wy = ux * Math.sin(this.phase) * 0.9;
        const sx = chase ? ux + wx : Math.cos(this.phase * 0.3);
        const sy = chase ? uy + wy : Math.sin(this.phase * 0.21);
        this.face(sx, sy);
        this.state = 'move';
        mv(this, sx * d.speed * dt, sy * d.speed * dt);
        this.z = 6 + Math.sin(this.phase * 1.3) * 2;
        break;
      }
      case 'charge': {
        if (this.state === 'windup') {
          if (this.t <= 0) {
            this.state = 'dash';
            this.t = 0.6;
          }
        } else if (this.state === 'dash') {
          const { mx, my } = ctx.move(this, this.dash.x * d.speed * 3.2 * dt, this.dash.y * d.speed * 3.2 * dt) || {};
          const blocked = mx !== undefined && Math.abs(mx) + Math.abs(my) < d.speed * 3.2 * dt * 0.3;
          if (this.t <= 0 || blocked) {
            this.state = 'idle';
            this.t = 1 + ctx.rng() * 0.6;
          }
        } else if (dist < 6 * TILE && this.t <= 0) {
          this.state = 'windup';
          this.t = 0.5;
          this.dash = { x: ux, y: uy };
          this.face(ux, uy);
        } else {
          this.state = 'move';
          this.face(ux, uy);
          if (dist < 10 * TILE) mv(this, ux * d.speed * 0.5 * dt, uy * d.speed * 0.5 * dt);
        }
        break;
      }
      case 'ambush': {
        if (this.state === 'disguised') {
          if (dist < 22) this.wake();
          return false;
        }
        if (this.state === 'wake') {
          if (this.t <= 0) this.state = 'move';
          break;
        }
        this.face(ux, uy);
        mv(this, ux * d.speed * dt, uy * d.speed * dt);
        break;
      }
      default:
        break;
    }
    return dist < this.radius + 6 && this.z < 8 + (d.behavior === 'flutter' || d.behavior === 'phase' ? 4 : 0);
  }

  wake() {
    if (this.state !== 'disguised') return;
    this.state = 'wake';
    this.t = 0.4;
  }
}

/** The swing's hit rectangle in world px. (px, py) = player feet. */
export function swingBox(px, py, dir, weaponType) {
  const w = WEAPON_TYPES[weaponType] || WEAPON_TYPES.sword;
  const cy = py - 6;
  if (dir === 'right') return { x: px, y: cy - w.width / 2, w: w.reach, h: w.width };
  if (dir === 'left') return { x: px - w.reach, y: cy - w.width / 2, w: w.reach, h: w.width };
  if (dir === 'up') return { x: px - w.width / 2, y: cy - w.reach, w: w.width, h: w.reach };
  return { x: px - w.width / 2, y: cy, w: w.width, h: w.reach };
}

export function boxHits(box, m) {
  const cx = Math.max(box.x, Math.min(m.x, box.x + box.w));
  const cy = Math.max(box.y, Math.min(m.y - 5, box.y + box.h));
  return Math.hypot(m.x - cx, m.y - 5 - cy) <= m.radius;
}

/** { n, crit } for one hit. mods: { crit, damageMult } */
export function rollDamage(weaponId, rng, mods = {}) {
  const w = WEAPONS[weaponId];
  const t = WEAPON_TYPES[w.type];
  let n = w.dmg[0] + Math.floor(rng() * (w.dmg[1] - w.dmg[0] + 1));
  const crit = rng() < t.crit + (mods.crit || 0);
  if (crit) n = Math.round(n * 1.8);
  return { n: Math.round(n * (mods.damageMult || 1)), crit };
}

/** Apply a hit. Returns { dealt, killed }. */
export function hitMonster(m, n, fromX, fromY, knock) {
  if (!m.alive) return { dealt: 0, killed: false };
  const dealt = Math.max(1, n - (m.def.def || 0));
  m.hp -= dealt;
  m.hurt = 0.2;
  if (m.state === 'disguised') m.wake();
  const dx = m.x - fromX;
  const dy = m.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const k = (knock || 20) * 9 * (m.def.behavior === 'charge' ? 0.6 : 1);
  m.vx = (dx / d) * k;
  m.vy = (dy / d) * k;
  if (m.state === 'dash') m.state = 'idle';
  if (m.hp <= 0) {
    m.hp = 0;
    m.state = 'dead';
    m.deadT = 0;
    return { dealt, killed: true };
  }
  return { dealt, killed: false };
}

export const playerDamage = (dmg, defense = 0) => Math.max(1, dmg - defense);

/** Monsters for a floor. spots: [{ x, y }] tiles. */
export function spawnMonsters(floor, spots, rng, startId = 1) {
  if (!spots?.length) return [];
  const tier = bandFor(floor).tier;
  const pool = Object.entries(MONSTERS).filter(([, m]) => m.tier === tier && (m.minFloor || 0) <= floor).map(([id]) => id);
  const [lo, hi] = MONSTERS_PER_FLOOR;
  const count = Math.min(spots.length, lo + Math.floor(rng() * (hi - lo + 1)) + Math.floor((floor % 20) / 7));
  const free = [...spots];
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = free.splice(Math.floor(rng() * free.length), 1)[0];
    const type = pool[Math.floor(rng() * pool.length)];
    const crab = MONSTERS[type].behavior === 'ambush';
    const m = new Monster(startId + i, type, s.x * TILE + 8, s.y * TILE + (crab ? 14 : 12)); // a hiding crab sits exactly where a rock would
    m.variant = Math.floor(rng() * 4);
    out.push(m);
  }
  return out;
}
