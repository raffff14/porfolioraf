// Phase 3 World section: bombs, glow jars, special mine floors and the recipes learned by going deeper.
// Installed onto World.prototype by installDeep (World.js); every wrapped method still calls the original.
//   deepLive  what is on the current floor only, never saved: { bombs, jars, piles, blasts }
//   deep      today's gathered bonuses, saved under `deep`: { day, taken: ['floor:x,y'], nests: [floor] }
import { TILE } from '../core/util.js';
import { ITEMS } from '../data/items.js';
import { RECIPE_BY_ID } from '../data/recipes.js';
import { ORES, MINE_FLOORS, HURT_INVULN, KNOCKBACK } from '../data/mines.js';
import { BOMBS, DEEP_RECIPES, MAX_LIVE_BOMBS, MAX_JARS, NEST_LOOT, SPECIALS } from '../data/deep.js';
import { blastTiles, inBlast, newBomb, burnFuses, cracks } from '../systems/Blast.js';
import { hitMonster, playerDamage, spawnMonsters } from '../systems/Combat.js';
import { specialFor, specialRng, applySpecial } from './maps/mineSpecial.js';
import { moveBody } from './collision.js';
import { invalidate } from './MapState.js';
import { T } from './tiles.js';

const BLAST_SECONDS = 0.45; // how long the flash is drawn
const TAKEN_RE = /^\d{1,2}:\d{1,3},\d{1,3}$/;
const emptyLive = () => ({ bombs: [], jars: [], piles: [], blasts: [] });

function cleanDeep(d) {
  const day = Number.isInteger(d?.day) ? d.day : -1;
  return {
    day,
    taken: Array.isArray(d?.taken) ? d.taken.filter((k) => typeof k === 'string' && TAKEN_RE.test(k)).slice(0, 2000) : [],
    nests: Array.isArray(d?.nests) ? d.nests.filter((f) => Number.isInteger(f) && f > 0 && f < MINE_FLOORS).slice(0, MINE_FLOORS) : [],
  };
}

const DeepMethods = {
  clearDeepLive() {
    this.deepLive = emptyLive();
  },

  /** Today's record of gathered bonuses (starts over each morning). */
  deepToday() {
    const day = this.dayIndex();
    if (!this.deep || this.deep.day !== day) this.deep = { day, taken: [], nests: [] };
    return this.deep;
  },

  deepTake(obj) {
    if (!this.map?.mine || !obj?.data?.bonus) return;
    const k = `${this.map.mine.floor}:${obj.tx},${obj.ty}`;
    const d = this.deepToday();
    if (!d.taken.includes(k)) d.taken.push(k);
  },

  /** Recipes come with depth. Returns the names of the new ones. */
  learnDeepRecipes() {
    const fresh = DEEP_RECIPES.filter((r) => r.depth <= this.mines.deepest && !this.knownRecipes.has(r.id));
    for (const r of fresh) this.knownRecipes.add(r.id);
    return fresh.map((r) => ITEMS[RECIPE_BY_ID[r.id].result].name);
  },

  /** Set a bomb or a glow jar down on the tile in front of you, or at your feet if that one is blocked. */
  useDeepItem(map, slot, tx, ty) {
    const id = this.inventory.slots[slot]?.id;
    const kind = ITEMS[id]?.deep;
    if (!kind) return { ok: false };
    if (!map?.mine) return { ok: false, msg: kind === 'bomb' ? 'Not up here! Bombs are for the mines.' : 'It only glows in the deep dark of the mines.' };
    const live = this.deepLive;
    const list = kind === 'bomb' ? live.bombs : live.jars;
    if (kind === 'bomb' && list.length >= MAX_LIVE_BOMBS) return { ok: false, msg: 'That is plenty of lit fuses. Stand back!' };
    if (kind === 'jar' && list.length >= MAX_JARS) return { ok: false, msg: 'This floor has all the jars it needs.' };
    const open = (x, y) => map.inBounds(x, y) && map.groundAt(x, y) === T.CAVE_FLOOR && !map.isSolid(x, y);
    const me = this.playerTile();
    const at = open(tx, ty) ? { x: tx, y: ty } : open(me.x, me.y) ? me : null;
    if (!at) return { ok: false, msg: 'No room for it here.' };
    if (kind === 'jar' && list.some((j) => j.tx === at.x && j.ty === at.y)) return { ok: false, msg: 'There is a jar there already.' };
    this.inventory.removeAt(slot, 1);
    list.push(kind === 'bomb' ? newBomb(id, at.x, at.y) : { tx: at.x, ty: at.y });
    if (kind === 'bomb') this.game?.bus.emit('deep:fuse', { type: id });
    return { ok: true, placed: id };
  },

  /** Real-time step: fuses burn, flashes fade, dropped goods hop into a bag with room. Returns { collapsed }. */
  deepStep(dt) {
    const live = this.deepLive;
    if (!this.map?.mine || !(dt > 0)) return {};
    for (const b of live.blasts) b.t += dt / BLAST_SECONDS;
    live.blasts = live.blasts.filter((b) => b.t < 1);
    this.collectPiles();
    const { live: burning, blown } = burnFuses(live.bombs, dt);
    live.bombs = burning;
    let collapsed = false;
    for (const b of blown) if (this.deepBlast(b).collapsed) collapsed = true;
    return { collapsed };
  },

  /** How many of `qty` fit in the bag right now. */
  roomFor(id, qty, quality = 0) {
    let n = qty;
    while (n > 0 && !this.inventory.canAdd(id, n, quality)) n--;
    return n;
  },

  collectPiles() {
    const live = this.deepLive;
    const p = this.player;
    for (const pile of live.piles) {
      if (Math.hypot(p.x - pile.x, p.y - 4 - pile.y) > 18) continue;
      const n = this.roomFor(pile.id, pile.qty, pile.quality);
      if (!n) continue;
      this.giveItem(pile.id, n, pile.quality);
      pile.qty -= n;
    }
    live.piles = live.piles.filter((q) => q.qty > 0);
  },

  /** One bomb goes off. Drops, XP and the hidden ladder all come from breakMineObject and onKill. */
  deepBlast(bomb) {
    const map = this.map;
    const spec = BOMBS[bomb.type];
    const live = this.deepLive;
    const cx = bomb.tx * TILE + 8;
    const cy = bomb.ty * TILE + 8;
    const spill = [];
    const broke = [];
    let tough = null;
    this.deepSpill = spill; // giveItem puts what the bag can't hold here instead of losing it
    try {
      const tiles = new Set(blastTiles(bomb.tx, bomb.ty, spec.r).map((t) => `${t.x},${t.y}`));
      for (const o of [...map.objects]) {
        if (!tiles.has(`${o.tx},${o.ty}`) || !this.isMineObject(o)) continue; // lifts, ladders and chests are never mine objects
        if (o.type === 'ore_node' && !cracks(bomb.type, ORES[o.data?.ore]?.minTier)) {
          tough = o.data.ore;
          continue;
        }
        this.breakMineObject(map, o);
        broke.push(o);
      }
      for (const m of [...this.monsters]) {
        if (!m.alive) continue;
        if (!inBlast(bomb, m.x, m.y, m.radius)) {
          if (inBlast(bomb, m.x, m.y, 2 * TILE)) m.wake(); // the noise gives a hiding crab a fright
          continue;
        }
        const r = hitMonster(m, spec.dmg, cx, cy, 30);
        this.fx.push({ kind: 'num', x: m.x, y: m.y - 14, n: r.dealt, crit: false, t: 0 }, { kind: 'spark', x: m.x, y: m.y - 6, t: 0 });
        if (r.killed) this.onKill(m);
      }
    } finally {
      this.deepSpill = null;
    }
    for (const s of spill) {
      const same = live.piles.find((q) => q.id === s.id && q.quality === s.quality && q.x === cx && q.y === cy);
      if (same) same.qty += s.qty;
      else live.piles.push({ ...s, x: cx, y: cy });
    }
    live.blasts.push({ x: cx, y: cy, r: spec.r, t: 0 });
    const p = this.player;
    let collapsed = false;
    if (inBlast(bomb, p.x, p.y, 2) && !(p.hurtT > 0) && p.health > 0) {
      const dmg = playerDamage(spec.self, this.gearStats().defense);
      p.health = Math.max(0, p.health - dmg);
      p.hurtT = HURT_INVULN;
      this.fx.push({ kind: 'num', x: p.x, y: p.y - 26, n: dmg, mine: true, t: 0 });
      const dx = p.x - cx;
      const dy = p.y - 4 - cy;
      const d = Math.hypot(dx, dy);
      if (d > 0.5) moveBody(p, map, (dx / d) * KNOCKBACK, (dy / d) * KNOCKBACK);
      this.game?.bus.emit('player:hurt', { dmg });
      collapsed = p.health <= 0;
    }
    this.game?.bus.emit('deep:blast', { type: bomb.type, x: cx, y: cy, r: spec.r, broke });
    if (spill.length) this.game?.toast?.('Your bag is full. The rest is lying where the blast was.', 3);
    else if (tough) this.game?.toast?.(`The ${tough} vein barely chipped. It needs a bigger bang.`, 2.6);
    return { broke, collapsed, spill };
  },

  nestClear() {
    return !this.monsters.some((m) => m.alive);
  },

  openNestChest(obj) {
    const floor = this.mineFloorNo;
    const day = this.deepToday();
    if (obj.opened || day.nests.includes(floor)) return { ok: false, msg: 'Empty.' };
    if (!this.nestClear()) {
      const n = this.monsters.filter((m) => m.alive).length;
      return { ok: false, msg: `Shut tight. ${n === 1 ? 'One creature is' : `${n} creatures are`} still guarding it. Some may look like rocks.` };
    }
    const loot = NEST_LOOT[this.map.mine.tier];
    // all or nothing, tried on a copy: three single checks could each count the same last free slot
    const trial = this.inventory.constructor.from(this.inventory.serialize(), this.inventory.size);
    if (loot.some(([id, n]) => trial.add(id, n) > 0)) return { ok: false, msg: 'Your bag is full.' };
    for (const [id, n] of loot) this.giveItem(id, n);
    day.nests.push(floor);
    obj.opened = true;
    invalidate(this.map);
    return { ok: true, msg: `The nest's hoard: ${loot.map(([id, n]) => (n > 1 ? `${n} ${ITEMS[id].name}` : ITEMS[id].name)).join(', ')}!` };
  },
};

export function installDeep(World) {
  const W = World.prototype;
  for (const [k, fn] of Object.entries(DeepMethods)) W[k] = fn;
  const wrap = (name, make) => {
    W[name] = make(W[name]);
  };
  wrap('resetMines', (base) => function resetMines() {
    base.call(this);
    this.deep = { day: -1, taken: [], nests: [] };
    this.clearDeepLive();
  });
  wrap('prepareMine', (base) => function prepareMine(floor) {
    this.clearDeepLive(); // the old floor is gone, and any lit fuse with it
    const map = base.call(this, floor);
    const n = map.mine.floor;
    const day = this.dayIndex();
    const kind = specialFor(this.seed, n, day);
    if (kind) {
      const rng = specialRng(this.seed, n, day, '|dress');
      const today = this.deepToday();
      const taken = new Set(today.taken.filter((k) => k.startsWith(`${n}:`)).map((k) => k.slice(k.indexOf(':') + 1)));
      if (applySpecial(map, kind, rng, taken)) {
        if (kind === 'grove') this.monsters = [];
        if (kind === 'nest') {
          const used = new Set(this.monsters.map((m) => `${Math.floor(m.x / TILE)},${Math.floor(m.y / TILE)}`));
          const spots = map.monsterSpots.filter((t) => !used.has(`${t.x},${t.y}`));
          this.monsters.push(...spawnMonsters(n, spots, rng, 1 + this.monsters.length).slice(0, SPECIALS.nest.extra));
          for (const o of map.objects) if (o.data?.nest) o.opened = today.nests.includes(n);
        }
        invalidate(map);
      }
    }
    const learned = this.learnDeepRecipes();
    if (learned.length) this.game?.toast?.(`New recipe${learned.length > 1 ? 's' : ''}: ${learned.join(', ')}`, 3);
    return map;
  });
  wrap('enter', (base) => function enter(mapId, where) {
    this.clearDeepLive();
    return base.call(this, mapId, where);
  });
  wrap('collapse', (base) => function collapse() {
    this.clearDeepLive();
    return base.call(this);
  });
  wrap('minesMorning', (base) => function minesMorning() {
    this.clearDeepLive();
    return base.call(this);
  });
  wrap('updateCombat', (base) => function updateCombat(dt) {
    const r = base.call(this, dt);
    if (r.collapsed) return r;
    return this.deepStep(dt).collapsed ? { ...r, collapsed: true } : r;
  });
  wrap('giveItem', (base) => function giveItem(id, qty = 1, quality = 0) {
    if (!this.deepSpill) return base.call(this, id, qty, quality);
    const n = this.roomFor(id, qty, quality);
    if (n > 0) base.call(this, id, n, quality);
    if (n < qty) this.deepSpill.push({ id, qty: qty - n, quality });
    return 0; // nothing is lost: the rest lies on the floor
  });
  wrap('breakMineObject', (base) => function breakMineObject(map, obj) {
    this.deepTake(obj);
    return base.call(this, map, obj);
  });
  wrap('onKill', (base) => function onKill(m) {
    const r = base.call(this, m);
    if (this.map?.special?.kind === 'nest' && this.nestClear() && !this.deepToday().nests.includes(this.mineFloorNo)) this.game?.toast?.('The nest is quiet. The chest clicks open.', 3);
    return r;
  });
  wrap('openMineChest', (base) => function openMineChest(obj) {
    return obj?.data?.nest ? this.openNestChest(obj) : base.call(this, obj);
  });
  wrap('pickForage', (base) => function pickForage(obj) {
    if (obj?.type !== 'glowcap') return base.call(this, obj);
    if (this.giveItem('glowcap', 1) > 0) return { ok: false, msg: 'Your bag is full.' };
    this.deepTake(obj);
    this.gainXp('foraging', 7);
    this.mapState.removeObject(this.map, obj);
    return { ok: true, msg: 'Found a Glowcap.' };
  });
  wrap('serialize', (base) => function serialize() {
    const s = base.call(this);
    s.deep = { day: this.deep.day, taken: [...this.deep.taken], nests: [...this.deep.nests] };
    return s;
  });
  wrap('load', (base) => function load(state) {
    const r = base.call(this, state); // resets the mines, so ours is read after it
    this.deep = cleanDeep(state?.deep);
    this.learnDeepRecipes(); // a save that is already deep knows them at once
    return r;
  });
}
