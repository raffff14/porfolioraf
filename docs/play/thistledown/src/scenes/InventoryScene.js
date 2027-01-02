// Backpack (36 slots; the top row is the hotbar) and crafting, as one tabbed overlay.
// Items: pick up / drop / swap / merge (confirm or click), split half or drop one (Use or right-click),
// sort, and discard by dropping a stack on the bin. Crafting: recipe list with ingredient check.
// Villagers (M3): everyone you've met — hearts, talked today, gifts this week, birthday, known gift tastes.
// Quests (T7, M6): world.questLog() — entries { id, title, kind, giverName, desc, objectives: [{ label, have, n, done }],
// state 'active'|'done'|'failed', due, daysLeft, reward, hidden }; grouped Active / Completed / Failed with a kind
// filter (All, Story, Requests = daily/weekly/seasonal, Side, Festival). Older entries ({ label, have, n }) still work.
// Log (M4): world.fishLog() and world.forageLog() — every fish (caught count, biggest) and forage find; unknown as ???.
// Gear (M5, on the Items tab): boots + 2 rings from world.equipment; Use/right-click a gear item in the bag (or drop a
// held one on its slot) to wear it via world.equip(slot); confirm/click a worn slot to take it off (world.unequip).
// Skills (M5): world.skillList() — level, XP bar, per-level perk and the level 5/10 perks.
import { drawPanel, drawButton, drawScrollbar } from '../ui/frame.js';
import { panelIntro, panelOutro, closeScene } from '../ui/anim.js'; // P2-E
import { drawText, measure, wrap, LINE_HEIGHT } from '../gfx/font.js';
import { P } from '../gfx/palette.js';
import { navSounds, uiSound } from '../ui/sounds.js';
import { pointInRect } from '../core/util.js';
import { ItemGrid, Hand, drawHeld, frameCell, isTool } from '../ui/ItemGrid.js';
import { drawItemDetails, drawHintBar, formatMoney, GOOD, BAD } from '../ui/Tooltip.js';
import { drawItemIcon } from '../gfx/icons.js';
import { getItem } from '../data/items.js';
import { RECIPES } from '../data/recipes.js';
import { canCraft, missing, craft } from '../systems/Crafting.js';
import { ConfirmScene } from './ConfirmScene.js';
import { portraitFor } from '../gfx/portraits.js';
import { eventLadder } from '../systems/Talk.js'; // P2: heart events seen, on the Villagers tab
import { drawHeartRing, drawLockedHeart } from '../gfx/romanceIcons.js'; // P2-C: candidate marker on the Villagers tab
import { SEASONS, SEASON_NAMES } from '../systems/Clock.js';
import { FISH } from '../data/fish.js';
import { FORAGE } from '../data/animals.js';
import { GEAR } from '../data/mines.js';
import { SKILLS, XP_TABLE, MAX_LEVEL } from '../data/skills.js';

// NPC looks (for portraits) load lazily so this screen still works before/without the villager data.
let NPCS = null;
import('../data/npcs.js').then((m) => (NPCS = m.NPCS || null)).catch(() => {});

const VROW = 22;
const EMPTY = '#c4a57a'; // unfilled hearts/ticks/dots: visible on the slot background
const VROWS = 5;
const TASTES = [
  ['loves', 'Loves'],
  ['likes', 'Likes'],
  ['dislikes', 'Dislikes'],
  ['hates', 'Hates'],
];

/** 'Fall 5' from { season: 'fall', day: 5 }. */
export function birthdayLabel(b) {
  if (!b) return '';
  const i = SEASONS.indexOf(b.season);
  return i < 0 ? '' : `${SEASON_NAMES[i]} ${b.day}`;
}

const PW = 256;
const PH = 200;
const TABS = [
  { key: 'items', label: 'Items' },
  { key: 'crafting', label: 'Crafting' },
  { key: 'villagers', label: 'Villagers' },
  { key: 'quests', label: 'Quests' },
  { key: 'log', label: 'Log' },
  { key: 'skills', label: 'Skills' },
];
const SKROW = 30;
const GEAR_SLOTS = [
  { kind: 'boots', which: 'boots', label: 'Boots' },
  { kind: 'ring', which: 0, label: 'Ring' },
  { kind: 'ring', which: 1, label: 'Ring' },
];
const BOTTOM = ['sort', 'gear0', 'gear1', 'gear2', 'trash'];
const LOG_ROW = 18;
const LOG_ROWS = 9;
const QROW = 11; // M6: one line per quest in the left column
const QLIST_W = 112;
const QUEST_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'story', label: 'Story' },
  { key: 'requests', label: 'Requests' },
  { key: 'side', label: 'Side' },
  { key: 'festival', label: 'Festival' },
];
const QUEST_SECTIONS = [
  ['active', 'Active'],
  ['done', 'Completed'],
  ['failed', 'Failed'],
];

/** Which filter group a quest kind belongs to. */
export function questGroup(kind) {
  if (kind === 'story') return 'story';
  if (kind === 'daily' || kind === 'weekly' || kind === 'seasonal') return 'requests';
  if (kind === 'festival') return 'festival';
  return 'side';
}

/** Normalise one questLog entry (M6 shape, or the T7 { label, have, n } shape). */
export function normalizeQuest(q) {
  const state = q.state === 'done' || q.state === 'failed' ? q.state : 'active';
  const num = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0);
  let objectives = Array.isArray(q.objectives) ? q.objectives.filter((o) => o && typeof o === 'object') : null;
  if (!objectives) objectives = q.label != null || q.n != null ? [{ label: q.label, have: q.have, n: q.n, done: state === 'done' }] : [];
  objectives = objectives.map((o) => {
    const n = num(o.n);
    const have = num(o.have);
    return { label: String(o.label ?? ''), have, n, done: !!o.done || state === 'done' || (n > 0 && have >= n) };
  });
  return {
    id: q.id,
    title: String(q.title || q.id || 'Quest'),
    kind: typeof q.kind === 'string' ? q.kind : 'side',
    giverName: String(q.giverName || q.giver || ''),
    desc: q.desc ? String(q.desc) : '',
    objectives,
    state,
    due: q.due ? String(q.due) : null,
    daysLeft: Number.isFinite(q.daysLeft) ? q.daysLeft : null,
    reward: q.reward ? String(q.reward) : '',
    hidden: !!q.hidden,
  };
}

const KIND_NAMES = {
  story: 'Main story', side: 'Side quest', npc: 'Favour', daily: 'Daily request', weekly: 'Weekly request', seasonal: 'Seasonal',
  collection: 'Collection', exploration: 'Exploration', farming: 'Farming challenge', festival: 'Festival', hidden: 'Secret', achievement: 'Milestone',
};
const LIST_ROW = 18;
const LIST_ROWS = 8;

export class InventoryScene {
  constructor(game, world, { tab = 'items' } = {}) {
    this.game = game;
    uiSound(game, 'ui_open'); // M8
    this.world = world;
    this.opaque = false;
    this.tab = TABS.some((t) => t.key === tab) ? tab : 'items';
    this.t = 0;
    this.hand = new Hand();
    this.grid = new ItemGrid(world.inventory, { cols: 12, rows: 3, tintRow: 0 });
    this.focus = 'grid'; // 'grid' | 'sort' | 'trash'
    this.recipeIndex = 0;
    this.recipeScroll = 0;
    this.villagerIndex = 0;
    this.villagerScroll = 0;
    this.questIndex = 0;
    this.questScroll = 0;
    this.logScroll = 0;
    this.skillIndex = 0;
    this.rects = {};
  }

  /** Met villagers from world.social (empty when the system isn't there yet). */
  get villagers() {
    let list = [];
    try {
      list = this.world.social?.summary?.() || [];
    } catch {
      list = [];
    }
    return list.filter((v) => v && v.met !== false);
  }

  /** world.questLog(): active first, then done (empty when the system isn't there yet). */
  get quests() {
    let list = [];
    try {
      list = typeof this.world.questLog === 'function' ? this.world.questLog() || [] : [];
    } catch {
      list = [];
    }
    return Array.isArray(list) ? list.filter((q) => q && typeof q === 'object') : [];
  }

  /** Rows for the Log tab: a heading, every fish, a heading, every forage find (data order). */
  get logRows() {
    const read = (name) => {
      try {
        const list = typeof this.world[name] === 'function' ? this.world[name]() : null;
        return Array.isArray(list) ? list.filter((e) => e && typeof e === 'object') : [];
      } catch {
        return [];
      }
    };
    const fishBy = new Map(read('fishLog').map((e) => [e.id, e]));
    const forBy = new Map(read('forageLog').map((e) => [e.id, e]));
    const n = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0);
    const fish = Object.entries(FISH).map(([id, d]) => {
      const e = fishBy.get(id) || {};
      return { kind: 'fish', id, name: e.name || d.name, count: n(e.caught), biggest: Number.isFinite(e.biggest) ? e.biggest : null };
    });
    const forage = Object.entries(FORAGE).map(([id, d]) => {
      const e = forBy.get(id) || {};
      return { kind: 'forage', id, name: e.name || d.name, count: n(e.found), biggest: null };
    });
    // Phase 4: the Old Ones, in a group of their own (never part of the fish count)
    const old = read('legendLog').map((e) => ({ kind: 'legend', id: e.id, name: e.name, count: n(e.caught), biggest: n(e.biggest), hint: e.hint || '' }));
    return [
      { kind: 'head', label: 'Fish', done: fish.filter((e) => e.count > 0).length, total: fish.length },
      ...fish,
      ...(old.length ? [{ kind: 'head', label: 'Old Ones (one of each)', done: old.filter((e) => e.count > 0).length, total: old.length }, ...old] : []),
      { kind: 'head', label: 'Forage', done: forage.filter((e) => e.count > 0).length, total: forage.length },
      ...forage,
    ];
  }

  /** world.equipment normalised to { boots, rings: [a, b] } (ids or null). */
  get equipment() {
    const e = this.world.equipment;
    const ok = (id) => (typeof id === 'string' && getItem(id) ? id : null);
    const rings = Array.isArray(e?.rings) ? e.rings : [];
    return { boots: ok(e?.boots), rings: [ok(rings[0]), ok(rings[1])] };
  }

  /** Equipped id for gear slot k (0 boots, 1-2 rings). */
  gearAt(k) {
    const e = this.equipment;
    return k === 0 ? e.boots : e.rings[k - 1];
  }

  /** world.gearStats() or null. */
  get gearStats() {
    try {
      const g = typeof this.world.gearStats === 'function' ? this.world.gearStats() : null;
      return g && typeof g === 'object' ? g : null;
    } catch {
      return null;
    }
  }

  /** Rows for the Skills tab: world.skillList(), or the five skills at level 0 when the system isn't there yet. */
  get skills() {
    let list = null;
    try {
      list = typeof this.world.skillList === 'function' ? this.world.skillList() : null;
    } catch {
      list = null;
    }
    if (!Array.isArray(list)) {
      list = Object.entries(SKILLS).map(([id, d]) => ({
        id, name: d.name, level: 0, xp: 0, nextXp: XP_TABLE[0], perLevel: d.perLevel,
        perks: Object.entries(d.perks || {}).map(([lv, text]) => ({ level: +lv, text, got: false })),
      }));
    }
    const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
    return list.filter((r) => r && typeof r === 'object').map((r) => {
      const level = Math.max(0, Math.min(MAX_LEVEL, Math.floor(num(r.level))));
      const def = SKILLS[r.id] || {};
      return {
        id: r.id, name: String(r.name || def.name || r.id || 'Skill'), level, xp: Math.max(0, num(r.xp)),
        nextXp: Number.isFinite(r.nextXp) ? r.nextXp : null, perLevel: String(r.perLevel || def.perLevel || ''),
        perks: (Array.isArray(r.perks) ? r.perks : []).filter((p) => p && typeof p === 'object').map((p) => ({ level: num(p.level), text: String(p.text || ''), got: !!p.got })),
      };
    });
  }

  get recipes() {
    const known = this.world.knownRecipes;
    return RECIPES.filter((r) => r.unlock === 'start' || known?.has?.(r.id));
  }

  // ---- lifecycle ----------------------------------------------------------
  close() {
    if (!this.hand.stow(this.world.inventory)) {
      this.game.toast('No room to put that down.');
      return;
    }
    closeScene(this.game, this); // P2-E: short fade out
  }

  setTab(key) {
    if (this.tab === key) return;
    if (!this.hand.empty && !this.hand.stow(this.world.inventory)) return;
    this.tab = key;
  }

  // ---- update -------------------------------------------------------------
  update(dt, { blocked } = {}) {
    this.t += dt;
    if (blocked) return;
    const input = this.game.input;
    if (input.pressed('inventory')) uiSound(this.game, 'ui_close');
    else navSounds(this.game); // M8
    if (input.pressed('cancel') || input.pressed('inventory') || input.pressed('pause')) {
      this.close();
      return;
    }
    const step = (input.pressed('hotbarNext') ? 1 : 0) - (input.pressed('hotbarPrev') ? 1 : 0);
    if (step) {
      const i = TABS.findIndex((t) => t.key === this.tab);
      this.setTab(TABS[(i + step + TABS.length) % TABS.length].key);
      return;
    }
    const m = input.mouse;
    if (m.clicked) {
      for (const t of TABS) {
        if (this.rects[`tab_${t.key}`] && pointInRect(m.x, m.y, this.rects[`tab_${t.key}`])) {
          this.setTab(t.key);
          return;
        }
      }
    }
    if (this.tab === 'items') this.updateItems(input);
    else if (this.tab === 'crafting') this.updateCrafting(input);
    else if (this.tab === 'quests') this.updateQuests(input);
    else if (this.tab === 'log') this.updateLog(input);
    else if (this.tab === 'skills') this.updateSkills(input);
    else this.updateVillagers(input);
  }

  /** M6: quests in the current filter, Active → Completed → Failed (each normalised). */
  questView() {
    const filter = QUEST_FILTERS.some((f) => f.key === this.questFilter) ? this.questFilter : 'all';
    const all = this.quests.map(normalizeQuest);
    const shown = all.filter((q) => filter === 'all' || questGroup(q.kind) === filter);
    const ordered = QUEST_SECTIONS.flatMap(([st]) => shown.filter((q) => q.state === st));
    return { filter, all, list: ordered };
  }

  updateQuests(input) {
    const m = input.mouse;
    const fi = Math.max(0, QUEST_FILTERS.findIndex((f) => f.key === this.questFilter));
    let nf = fi;
    if (input.nav('left')) nf = (fi - 1 + QUEST_FILTERS.length) % QUEST_FILTERS.length;
    if (input.nav('right')) nf = (fi + 1) % QUEST_FILTERS.length;
    if (m.clicked) (this.rects.questFilters || []).forEach((r) => pointInRect(m.x, m.y, r) && (nf = r.i));
    if (nf !== fi || !this.questFilter) {
      this.questFilter = QUEST_FILTERS[nf].key;
      this.questIndex = 0;
      this.questScroll = 0;
    }
    const { list } = this.questView();
    if (!list.length) return;
    this.questIndex = Math.max(0, Math.min(this.questIndex, list.length - 1));
    if (input.nav('up')) this.questIndex = (this.questIndex - 1 + list.length) % list.length;
    if (input.nav('down')) this.questIndex = (this.questIndex + 1) % list.length;
    if (m.wheel) this.questIndex = Math.max(0, Math.min(list.length - 1, this.questIndex + Math.sign(m.wheel)));
    (this.rects.quests || []).forEach((r) => {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.questIndex = r.i;
    });
  }

  updateLog(input) {
    const max = Math.max(0, this.logRows.length - LOG_ROWS);
    const m = input.mouse;
    if (input.nav('up')) this.logScroll -= 1;
    if (input.nav('down')) this.logScroll += 1;
    if (m.wheel) this.logScroll += Math.sign(m.wheel) * 2;
    this.logScroll = Math.max(0, Math.min(max, this.logScroll));
  }

  updateSkills(input) {
    const list = this.skills;
    if (!list.length) return;
    const m = input.mouse;
    this.skillIndex = Math.min(this.skillIndex, list.length - 1);
    if (input.nav('up')) this.skillIndex = (this.skillIndex - 1 + list.length) % list.length;
    if (input.nav('down')) this.skillIndex = (this.skillIndex + 1) % list.length;
    if (m.wheel) this.skillIndex = Math.max(0, Math.min(list.length - 1, this.skillIndex + Math.sign(m.wheel)));
    (this.rects.skills || []).forEach((r) => {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.skillIndex = r.i;
    });
  }

  updateVillagers(input) {
    const list = this.villagers;
    if (!list.length) return;
    const m = input.mouse;
    this.villagerIndex = Math.min(this.villagerIndex, list.length - 1);
    if (input.nav('up')) this.villagerIndex = (this.villagerIndex - 1 + list.length) % list.length;
    if (input.nav('down')) this.villagerIndex = (this.villagerIndex + 1) % list.length;
    if (m.wheel) this.villagerIndex = Math.max(0, Math.min(list.length - 1, this.villagerIndex + Math.sign(m.wheel)));
    (this.rects.villagers || []).forEach((r) => {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.villagerIndex = r.i;
    });
    if (this.villagerIndex < this.villagerScroll) this.villagerScroll = this.villagerIndex;
    if (this.villagerIndex >= this.villagerScroll + VROWS) this.villagerScroll = this.villagerIndex - VROWS + 1;
    this.villagerScroll = Math.max(0, Math.min(Math.max(0, list.length - VROWS), this.villagerScroll));
  }

  updateItems(input) {
    const inv = this.world.inventory;
    const m = input.mouse;
    // Mouse
    const hov = this.grid.hover(input);
    if (hov >= 0 && (m.moved || m.clicked || m.rightClicked)) this.focus = 'grid';
    const gearHov = (this.rects.gear || []).findIndex((r) => pointInRect(m.x, m.y, r));
    if (m.clicked || m.rightClicked) {
      if (hov >= 0) {
        if (m.clicked) this.hand.primary(inv, this.grid.slot);
        else if (!this.wearFromSlot(this.grid.slot)) this.hand.secondary(inv, this.grid.slot);
        return;
      }
      if (m.clicked && gearHov >= 0) {
        this.focus = `gear${gearHov}`;
        this.gearPress(gearHov);
        return;
      }
      if (m.clicked && this.rects.sort && pointInRect(m.x, m.y, this.rects.sort)) {
        this.focus = 'sort';
        this.sort();
        return;
      }
      if (m.clicked && this.rects.trash && pointInRect(m.x, m.y, this.rects.trash)) {
        this.focus = 'trash';
        this.discard();
        return;
      }
    }
    if (m.moved) {
      if (gearHov >= 0) this.focus = `gear${gearHov}`;
      else if (this.rects.sort && pointInRect(m.x, m.y, this.rects.sort)) this.focus = 'sort';
      else if (this.rects.trash && pointInRect(m.x, m.y, this.rects.trash)) this.focus = 'trash';
    }
    // Keyboard / gamepad
    if (this.focus === 'grid') {
      const exit = this.grid.navigate(input);
      if (exit === 'down') {
        const col = this.grid.index % 12;
        this.focus = col < 3 ? 'sort' : col < 6 ? `gear${col - 3}` : 'trash';
      }
      if (input.confirmPressed()) this.hand.primary(inv, this.grid.slot);
      else if (input.pressed('use') && !this.wearFromSlot(this.grid.slot)) this.hand.secondary(inv, this.grid.slot);
    } else {
      const gk = this.focus.startsWith('gear') ? +this.focus.slice(4) : -1;
      if (input.nav('up')) {
        this.grid.index = this.focus === 'sort' ? 24 : gk >= 0 ? 27 + gk : 35;
        this.focus = 'grid';
        return;
      }
      const d = (input.nav('right') ? 1 : 0) - (input.nav('left') ? 1 : 0);
      if (d) {
        const i = Math.max(0, BOTTOM.indexOf(this.focus));
        this.focus = BOTTOM[(i + d + BOTTOM.length) % BOTTOM.length];
        return;
      }
      if (input.confirmPressed()) {
        if (this.focus === 'sort') this.sort();
        else if (gk >= 0) this.gearPress(gk);
        else this.discard();
      }
    }
  }

  /** Use/right-click on a bag slot: wear it when it's gear and the hand is empty. Returns true if it was gear. */
  wearFromSlot(i) {
    const st = this.world.inventory.slots[i];
    if (!this.hand.empty || !st || !getItem(st.id)?.gear) return false;
    this.equipSlot(i);
    return true;
  }

  equipSlot(i) {
    const fn = this.world.equip;
    if (typeof fn !== 'function') {
      this.game.toast("You can't wear gear yet.");
      return;
    }
    let r;
    try {
      r = fn.call(this.world, i);
    } catch {
      r = { ok: false, msg: "That didn't work." };
    }
    if (r?.msg) this.game.toast(r.msg);
  }

  /** Confirm/click on gear slot k: wear the held item there, or take off what's worn. */
  gearPress(k) {
    const slot = GEAR_SLOTS[k];
    if (!slot) return;
    const held = this.hand.stack;
    if (held) {
      const kind = getItem(held.id)?.gear;
      if (kind !== slot.kind) {
        this.game.toast(slot.kind === 'boots' ? 'Only boots go there.' : 'Only rings go there.');
        return;
      }
      const id = held.id;
      if (!this.hand.stow(this.world.inventory)) {
        this.game.toast('No room in your bag.');
        return;
      }
      const idx = this.world.inventory.slots.findIndex((s) => s?.id === id);
      if (idx >= 0) this.equipSlot(idx);
      return;
    }
    if (this.gearAt(k)) {
      const fn = this.world.unequip;
      if (typeof fn !== 'function') {
        this.game.toast("You can't take that off yet.");
        return;
      }
      let r;
      try {
        r = fn.call(this.world, slot.which);
      } catch {
        r = { ok: false, msg: "That didn't work." };
      }
      if (r?.msg) this.game.toast(r.msg);
      return;
    }
    this.game.toast(slot.kind === 'boots' ? 'Use a pair of boots in your bag to wear them.' : 'Use a ring in your bag to wear it.');
  }

  sort() {
    this.hand.stow(this.world.inventory);
    this.world.inventory.sort();
    this.game.bus?.emit?.('inventory:sorted', {});
  }

  discard() {
    const s = this.hand.stack;
    if (!s) {
      this.game.toast('Drop a held item here to throw it away.');
      return;
    }
    if (isTool(s.id)) {
      this.game.toast("You can't throw away your tools.");
      return;
    }
    const name = getItem(s.id)?.name || s.id;
    this.game.push(
      new ConfirmScene(this.game, {
        title: 'Throw away?',
        message: `${s.qty > 1 ? `${s.qty} x ` : ''}${name} will be gone for good.`,
        options: [
          { label: 'Throw away', value: true },
          { label: 'Keep it', value: false },
        ],
        index: 1,
        onChoose: (yes) => {
          if (yes && this.hand.stack === s) {
            this.hand.stack = null;
            this.game.bus?.emit?.('item:discarded', { id: s.id, qty: s.qty });
          }
        },
      }),
    );
  }

  updateCrafting(input) {
    const list = this.recipes;
    if (!list.length) return;
    this.recipeIndex = Math.min(this.recipeIndex, list.length - 1);
    const m = input.mouse;
    if (input.nav('up')) this.recipeIndex = (this.recipeIndex - 1 + list.length) % list.length;
    if (input.nav('down')) this.recipeIndex = (this.recipeIndex + 1) % list.length;
    if (m.wheel) this.recipeIndex = Math.max(0, Math.min(list.length - 1, this.recipeIndex + m.wheel));
    (this.rects.recipes || []).forEach((r) => {
      if (pointInRect(m.x, m.y, r) && (m.moved || m.clicked)) this.recipeIndex = r.i;
    });
    const clickCraft = m.clicked && this.rects.craft && pointInRect(m.x, m.y, this.rects.craft);
    if (input.confirmPressed() || clickCraft) this.craftSelected();
    // keep the selection visible
    if (this.recipeIndex < this.recipeScroll) this.recipeScroll = this.recipeIndex;
    if (this.recipeIndex >= this.recipeScroll + LIST_ROWS) this.recipeScroll = this.recipeIndex - LIST_ROWS + 1;
    this.recipeScroll = Math.max(0, Math.min(Math.max(0, list.length - LIST_ROWS), this.recipeScroll));
  }

  craftSelected() {
    const r = this.recipes[this.recipeIndex];
    if (!r) return;
    const res = craft(r, this.world.inventory);
    const name = getItem(r.result)?.name || r.result;
    if (res.ok) {
      this.game.bus?.emit?.('item:gained', { id: r.result, qty: r.qty || 1, source: 'craft' });
      this.game.bus?.emit?.('item:crafted', { id: r.result, qty: r.qty || 1, recipe: r.id });
    } else if (res.reason === 'space') this.game.toast('Your backpack is full.');
    else this.game.toast(`Not enough materials for ${name}.`);
  }

  // ---- render -------------------------------------------------------------
  render(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(18,12,24,0.5)';
    ctx.fillRect(0, 0, g.width, g.height);
    const x = Math.round((g.width - PW) / 2);
    const y = Math.max(16, Math.round((g.height - PH) / 2) - 4);
    panelIntro(ctx, this); // P2-E: gentle slide + fade in

    // P2-E: tabs sit on the panel's top edge as little icon tabs; the open one also shows its name
    // (mouse-over names the others). Widths come from tabLayout().
    const m = g.input?.mouse;
    let hoverTab = null;
    const lay = tabLayout(TABS, this.tab, PW);
    let tx = x + lay.left;
    for (const t of TABS) {
      const on = t.key === this.tab;
      const w = on ? lay.onW : lay.offW;
      const r = this.rects[`tab_${t.key}`] || (this.rects[`tab_${t.key}`] = { x: 0, y: 0, w: 0, h: 0 });
      r.x = tx;
      r.y = y - 13;
      r.w = w;
      r.h = 16;
      const hov = !on && m && g.input.lastDevice === 'mouse' && pointInRect(m.x, m.y, r);
      if (hov) hoverTab = t;
      drawPanel(ctx, r.x, on ? r.y - 1 : r.y + 1, r.w, r.h, on ? 'paper' : 'dark', { shadow: false });
      if (hov) {
        ctx.fillStyle = 'rgba(247,215,116,0.18)';
        ctx.fillRect(r.x + 1, r.y + 2, r.w - 2, r.h - 2);
      }
      const iy = on ? r.y + 2 : r.y + 4;
      drawTabIcon(ctx, t.key, r.x + (on ? 5 : Math.floor((r.w - 9) / 2)), iy, on);
      if (on) drawText(ctx, t.label, r.x + 17, r.y + 3, { color: P.text });
      tx += w + 2;
    }
    drawPanel(ctx, x, y, PW, PH, 'wood');
    drawText(ctx, formatMoney(this.world.money), x + PW - 12, y + 9, { color: P.goldText, align: 'right' });

    if (this.tab === 'items') this.renderItems(ctx, x, y);
    else if (this.tab === 'crafting') this.renderCrafting(ctx, x, y);
    else if (this.tab === 'quests') this.renderQuests(ctx, x, y);
    else if (this.tab === 'log') this.renderLog(ctx, x, y);
    else if (this.tab === 'skills') this.renderSkills(ctx, x, y);
    else this.renderVillagers(ctx, x, y);

    if (g.top === this) {
      if (this.tab === 'items') {
        drawHintBar(ctx, g, [
          ['interact', 'Pick up/place'],
          ['use', 'Split/Wear'],
          ['hotbarNext', 'Crafting'],
          ['cancel', 'Close'],
        ]);
      } else if (this.tab === 'crafting') {
        drawHintBar(ctx, g, [
          ['interact', 'Craft'],
          ['hotbarPrev', 'Items'],
          ['hotbarNext', 'Villagers'],
          ['cancel', 'Close'],
        ]);
      } else if (this.tab === 'quests') {
        drawHintBar(ctx, g, [
          ['up', 'Choose'],
          ['left', 'Filter'],
          ['hotbarPrev', 'Villagers'],
          ['hotbarNext', 'Log'],
          ['cancel', 'Close'],
        ]);
      } else if (this.tab === 'log') {
        drawHintBar(ctx, g, [
          ['up', 'Scroll'],
          ['hotbarPrev', 'Quests'],
          ['hotbarNext', 'Skills'],
          ['cancel', 'Close'],
        ]);
      } else if (this.tab === 'skills') {
        drawHintBar(ctx, g, [
          ['up', 'Choose'],
          ['hotbarPrev', 'Log'],
          ['hotbarNext', 'Items'],
          ['cancel', 'Close'],
        ]);
      } else {
        drawHintBar(ctx, g, [
          ['hotbarPrev', 'Crafting'],
          ['hotbarNext', 'Quests'],
          ['cancel', 'Close'],
        ]);
      }
    }
    if (hoverTab) {
      const r = this.rects[`tab_${hoverTab.key}`];
      const w = measure(hoverTab.label) + 10;
      drawPanel(ctx, Math.round(r.x + r.w / 2 - w / 2), r.y - 14, w, 13, 'dark');
      drawText(ctx, hoverTab.label, Math.round(r.x + r.w / 2), r.y - 11, { color: P.parchment, align: 'center' });
    }
    panelOutro(ctx);
  }

  renderItems(ctx, x, y) {
    const gx = x + 20;
    drawText(ctx, 'Backpack', gx, y + 9, { color: P.frame });
    drawText(ctx, 'top row = hotbar', gx + measure('Backpack') + 8, y + 9, { color: P.textSoft });
    this.grid.render(ctx, gx, y + 22, {
      active: this.focus === 'grid',
      selected: this.world.hotbar ?? -1,
      t: this.t,
    });
    const by = y + 22 + this.grid.height + 6;

    // Sort button
    const sort = { x: gx, y: by + 2, w: 44, h: 14 };
    this.rects.sort = sort;
    const mi = this.game.input?.mouse;
    drawButton(ctx, sort, null, { focus: this.focus === 'sort', hover: !!mi && pointInRect(mi.x, mi.y, sort) });
    drawSortIcon(ctx, sort.x + 6, sort.y + 3);
    drawText(ctx, 'Sort', sort.x + 16, sort.y + 4, { color: P.text });

    // Trash slot
    const trash = { x: gx + this.grid.width - 18, y: by, w: 18, h: 18 };
    this.rects.trash = trash;
    drawPanel(ctx, trash.x, trash.y, 18, 18, 'slot');
    drawBin(ctx, trash.x + 4, trash.y + 3, !this.hand.empty);
    if (this.focus === 'trash') frameCell(ctx, trash.x, trash.y, 18, 18, P.highlight);
    drawText(ctx, 'Bin', trash.x - 4, trash.y + 6, { color: P.textSoft, align: 'right' });

    // M5 gear: boots + 2 rings between Sort and the bin, health and defence beside them
    this.rects.gear = [];
    GEAR_SLOTS.forEach((gs, k) => {
      const r = { x: gx + 52 + k * 20, y: by, w: 18, h: 18 };
      this.rects.gear.push(r);
      drawPanel(ctx, r.x, r.y, 18, 18, 'slot');
      const id = this.gearAt(k);
      if (id) drawItemIcon(ctx, id, r.x + 1, r.y + 1, {});
      else drawGearGhost(ctx, r.x + 4, r.y + 4, gs.kind);
      if (this.focus === `gear${k}`) frameCell(ctx, r.x, r.y, 18, 18, P.highlight);
    });
    const sx = gx + 52 + 3 * 20 + 2;
    const room = trash.x - 4 - measure('Bin') - 4 - sx;
    const pl = this.world.player;
    if (pl && Number.isFinite(pl.health) && pl.maxHealth > 0) {
      const hp = `${Math.max(0, Math.round(pl.health))}/${Math.round(pl.maxHealth)}`;
      const txt = measure(`Health ${hp}`) <= room ? `Health ${hp}` : `HP ${hp}`;
      drawText(ctx, fit(txt, room), sx, by + 1, { color: pl.health < pl.maxHealth * 0.25 ? BAD : P.text });
    }
    const gst = this.gearStats;
    if (gst) drawText(ctx, fit(`Def ${Math.round(gst.defense || 0)}`, room), sx, by + 11, { color: P.textSoft });

    // details card
    const dy = by + 24;
    ctx.fillStyle = P.parchmentDark;
    ctx.fillRect(gx, dy - 4, this.grid.width, 1);
    const gk = this.focus.startsWith('gear') ? +this.focus.slice(4) : -1;
    const shown = this.hand.stack || (this.focus === 'grid' ? this.grid.stack : null);
    if (shown) drawItemDetails(ctx, shown, gx, dy, this.grid.width, { maxLines: 3, world: this.world, maxY: y + PH - 6 });
    else if (gk >= 0) this.renderGearDetails(ctx, gk, gx, dy, this.grid.width);
    else drawText(ctx, 'Empty slot', gx, dy, { color: P.textSoft });

    const cursor = this.focus === 'grid' ? this.grid.cellRect(this.grid.index) : this.focus === 'sort' ? sort : gk >= 0 ? this.rects.gear[gk] : trash;
    drawHeld(ctx, this.hand.stack, this.game.input, cursor);
  }

  /** Details for an equipped (or empty) gear slot, plus the summary of everything worn. */
  renderGearDetails(ctx, k, x, y, w) {
    const slot = GEAR_SLOTS[k];
    const id = this.gearAt(k);
    let cy = y;
    if (id) cy = drawItemDetails(ctx, { id, qty: 1 }, x, y, w, { maxLines: 2, showPrice: false });
    else {
      drawText(ctx, `${slot.label}: empty`, x, cy, { color: P.textSoft });
      cy += LINE_HEIGHT;
      drawText(ctx, fit(slot.kind === 'boots' ? 'Use boots in your bag to wear them.' : 'Use a ring in your bag to wear it.', w), x, cy, { color: P.textSoft });
      cy += LINE_HEIGHT;
    }
    const sum = gearSummary(this.gearStats);
    if (sum) drawText(ctx, fit(`Worn: ${sum}`, w), x, cy + 2, { color: GOOD });
  }

  renderCrafting(ctx, x, y) {
    const inv = this.world.inventory;
    const list = this.recipes;
    const lx = x + 12;
    const ly = y + 22;
    const lw = 122;
    drawText(ctx, 'Recipes', lx + 2, y + 9, { color: P.frame });
    drawPanel(ctx, lx, ly, lw, LIST_ROW * LIST_ROWS + 4, 'slot');
    this.rects.recipes = [];
    for (let k = 0; k < LIST_ROWS; k++) {
      const i = this.recipeScroll + k;
      const r = list[i];
      if (!r) break;
      const row = { x: lx + 2, y: ly + 2 + k * LIST_ROW, w: lw - 4, h: LIST_ROW, i };
      this.rects.recipes.push(row);
      const ok = canCraft(r, inv);
      if (i === this.recipeIndex) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
      if (!ok) ctx.globalAlpha = 0.45;
      drawItemIcon(ctx, r.result, row.x + 1, row.y + 1, { qty: r.qty || 1 });
      ctx.globalAlpha = 1;
      const name = getItem(r.result)?.name || r.result;
      drawText(ctx, name, row.x + 20, row.y + 6, { color: ok ? P.text : P.textSoft });
    }
    if (list.length > LIST_ROWS) {
      if (this.recipeScroll > 0) drawText(ctx, '\u25b2', lx + lw - 8, ly - 9, { color: P.frame });
      if (this.recipeScroll + LIST_ROWS < list.length) drawText(ctx, '\u25bc', lx + lw - 8, ly + LIST_ROW * LIST_ROWS + 6, { color: P.frame });
      drawScrollbar(ctx, lx + lw + 1, ly + 2, LIST_ROW * LIST_ROWS, this.recipeScroll, LIST_ROWS, list.length); // P2-E
    }

    // details
    const r = list[this.recipeIndex];
    const dx = lx + lw + 8;
    const dw = x + PW - 12 - dx;
    if (!r) {
      drawText(ctx, 'No recipes yet.', dx, ly + 4, { color: P.textSoft });
      return;
    }
    const it = getItem(r.result);
    drawItemIcon(ctx, r.result, dx, ly, { scale: 1 });
    const title = `${it?.name || r.result}${(r.qty || 1) > 1 ? ` x${r.qty}` : ''}`;
    drawText(ctx, title, dx + 20, ly + 5, { color: P.text });
    let cy = ly + 22;
    for (const l of wrap(it?.desc || '', dw).slice(0, 3)) {
      drawText(ctx, l, dx, cy, { color: P.textSoft });
      cy += LINE_HEIGHT;
    }
    cy += 4;
    drawText(ctx, 'Needs', dx, cy, { color: P.frame });
    cy += LINE_HEIGHT + 1;
    const short = new Map(missing(r, inv).map((m) => [m.id, m]));
    for (const [id, need] of r.ingredients) {
      const have = inv.count(id);
      drawItemIcon(ctx, id, dx, cy - 4, {});
      const enough = !short.has(id) && have >= need;
      drawText(ctx, getItem(id)?.name || id, dx + 19, cy + 1, { color: P.text });
      drawText(ctx, `${Math.min(have, 9999)}/${need}`, dx + dw, cy + 1, { color: enough ? GOOD : BAD, align: 'right' });
      cy += 17;
    }
    const ok = canCraft(r, inv);
    const btn = { x: dx, y: y + PH - 26, w: dw, h: 16 };
    this.rects.craft = btn;
    const mc = this.game.input?.mouse;
    drawButton(ctx, btn, ok ? 'Craft' : 'Missing items', { focus: ok, disabled: !ok, hover: !!mc && pointInRect(mc.x, mc.y, btn) }); // P2-E
  }
}

/** Portrait look for a summary entry (entry.look, else the villager data). */
function lookOf(v) {
  return v.look || NPCS?.[v.id]?.look || null;
}

/** Child faces sit lower in the 40px portrait; crop rows follow. */
function faceCropY(look) {
  return 9 + (look?.build === 'child' ? 3 : look?.build === 'elder' ? 1 : 0);
}

InventoryScene.prototype.renderVillagers = function renderVillagers(ctx, x, y) {
  const list = this.villagers;
  const lx = x + 12;
  const lw = PW - 24;
  const ly = y + 20;
  drawText(ctx, 'Villagers', lx + 2, y + 9, { color: P.frame });
  this.rects.villagers = [];
  if (!list.length) {
    drawPanel(ctx, lx, ly, lw, VROW * VROWS + 4, 'slot');
    drawText(ctx, 'Nobody to show yet.', lx + lw / 2, ly + (VROW * VROWS) / 2 - 2, { color: P.textSoft, align: 'center' });
    return;
  }
  drawText(ctx, `${list.length} met`, lx + 2 + measure('Villagers') + 8, y + 9, { color: P.textSoft });
  drawPanel(ctx, lx, ly + 2, lw, VROW * VROWS + 4, 'slot');
  for (let k = 0; k < VROWS; k++) {
    const i = this.villagerScroll + k;
    const v = list[i];
    if (!v) break;
    const row = { x: lx + 2, y: ly + 4 + k * VROW, w: lw - 4, h: VROW, i };
    this.rects.villagers.push(row);
    if (i === this.villagerIndex) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
    const look = lookOf(v);
    if (look) ctx.drawImage(portraitFor(look, 'neutral'), 10, faceCropY(look), 20, 20, row.x + 1, row.y + 1, 20, 20);
    else drawText(ctx, '?', row.x + 11, row.y + 7, { color: P.textSoft, align: 'center' });
    drawText(ctx, v.short || v.name || v.id, row.x + 25, row.y + 3, { color: P.text });
    drawText(ctx, birthdayLabel(v.birthday), row.x + row.w - 3, row.y + 3, { color: P.textSoft, align: 'right' });
    const hearts = Math.max(0, Math.min(10, Math.floor(v.hearts || 0)));
    for (let h = 0; h < 10; h++) drawHeart(ctx, row.x + 25 + h * 8, row.y + 13, h < hearts);
    if (v.candidate) { // Phase 2 romance: heart ring + Friend/Dating/Engaged/Spouse; hearts past the cap show tied up
      for (let h = Math.max(hearts, v.capHearts ?? 10); h < 10; h++) drawLockedHeart(ctx, row.x + 25 + h * 8, row.y + 13);
      const nx = row.x + 25 + measure(v.short || v.name || v.id) + 4;
      drawHeartRing(ctx, nx, row.y + 2, v.stage);
      if (v.status) drawText(ctx, v.status, nx + 12, row.y + 3, { color: v.stage === 'single' ? P.textSoft : P.frame });
    }
    const ix = row.x + 25 + 84;
    drawCheck(ctx, ix, row.y + 13, !!v.talkedToday);
    for (let d = 0; d < 2; d++) drawGiftDot(ctx, ix + 12 + d * 7, row.y + 13, (v.giftsThisWeek || 0) > d);
  }
  if (list.length > VROWS) {
    // arrows sit in the panel's right margin so they never cover row text or the detail strip
    if (this.villagerScroll > 0) drawText(ctx, '\u25b2', lx + lw + 1, ly + 4, { color: P.frame });
    if (this.villagerScroll + VROWS < list.length) drawText(ctx, '\u25bc', lx + lw + 1, ly + VROW * VROWS - 6, { color: P.frame });
  }

  // detail strip: portrait, role, known gift tastes
  const v = list[this.villagerIndex];
  const dy = ly + VROW * VROWS + 10;
  const look = lookOf(v);
  if (look) {
    drawPanel(ctx, lx, dy, 44, 44, 'paper');
    ctx.drawImage(portraitFor(look, (v.hearts || 0) >= 4 ? 'happy' : 'neutral'), lx + 2, dy + 2);
  }
  const tx = lx + (look ? 50 : 2);
  const tw = lx + lw - tx;
  const role = v.role ? `${v.name || v.short} - ${v.role}` : v.name || v.short || v.id;
  // P2: heart events seen so far, e.g. "Events 2/5", right of the name
  let evLabel = '';
  try {
    const ladder = eventLadder(this.world?.dialogue?.[v.id], (e) => this.world.relationships.sawEvent(v.id, e));
    if (ladder.length) evLabel = `Events ${ladder.filter((e) => e.seen).length}/${ladder.length}`;
  } catch {
    evLabel = '';
  }
  const evW = evLabel ? measure(evLabel) + 6 : 0;
  drawText(ctx, fit(role, tw - evW), tx, dy + 1, { color: P.text });
  if (evLabel) drawText(ctx, evLabel, lx + lw, dy + 1, { color: P.textSoft, align: 'right' });
  TASTES.forEach(([key, label], i) => {
    const ids = v.known?.[key] || [];
    const names = ids.map((id) => getItem(id)?.name || id).join(', ');
    const ly2 = dy + 12 + i * LINE_HEIGHT;
    drawText(ctx, label, tx, ly2, { color: P.frame });
    drawText(ctx, fit(names || '???', tw - 44), tx + 44, ly2, { color: names ? P.text : P.textSoft });
  });
};

InventoryScene.prototype.renderQuests = function renderQuests(ctx, x, y) {
  const { filter, all, list } = this.questView();
  const lx = x + 12;
  drawText(ctx, 'Quests', lx + 2, y + 9, { color: P.frame });
  const activeN = all.filter((q) => q.state === 'active').length;
  if (all.length) drawText(ctx, `${activeN} active`, lx + 2 + measure('Quests') + 8, y + 9, { color: P.textSoft });

  // filter chips
  this.rects.questFilters = [];
  let fx = lx;
  const fy = y + 20;
  QUEST_FILTERS.forEach((f, i) => {
    const w = measure(f.label) + 8;
    const r = { x: fx, y: fy, w, h: 12, i };
    this.rects.questFilters.push(r);
    const on = f.key === filter;
    drawPanel(ctx, r.x, r.y, r.w, r.h, on ? 'select' : 'slot');
    drawText(ctx, f.label, r.x + w / 2, r.y + 3, { color: on ? P.text : P.textSoft, align: 'center' });
    fx += w + 3;
  });

  // left column: sections and quest rows
  const ly = y + 36;
  const lh = PH - 36 - 10;
  const rows = Math.floor((lh - 4) / QROW);
  drawPanel(ctx, lx, ly, QLIST_W, lh, 'slot');
  this.rects.quests = [];
  if (!list.length) {
    const msg = all.length ? 'Nothing here under this filter.' : 'No quests yet. Letters from the villagers arrive with the morning post, and the notice board posts requests.';
    const lines = wrap(msg, PW - 48);
    lines.forEach((l, i) => drawText(ctx, l, x + PW / 2, ly + 40 + i * LINE_HEIGHT, { color: P.textSoft, align: 'center' }));
    return;
  }
  this.questIndex = Math.max(0, Math.min(this.questIndex, list.length - 1));
  // flatten into display lines: headers + quests
  const lines = [];
  for (const [st, label] of QUEST_SECTIONS) {
    const qs = list.filter((q) => q.state === st);
    if (!qs.length) continue;
    lines.push({ head: `${label} (${qs.length})` });
    for (const q of qs) lines.push({ q, i: list.indexOf(q) });
  }
  const selLine = lines.findIndex((l) => l.i === this.questIndex);
  if (selLine < this.questScroll) this.questScroll = Math.max(0, selLine - (lines[selLine - 1]?.head ? 1 : 0));
  if (selLine >= this.questScroll + rows) this.questScroll = selLine - rows + 1;
  this.questScroll = Math.max(0, Math.min(this.questScroll, Math.max(0, lines.length - rows)));
  for (let k = 0; k < rows; k++) {
    const ln = lines[this.questScroll + k];
    if (!ln) break;
    const ry = ly + 2 + k * QROW;
    if (ln.head) {
      drawText(ctx, ln.head, lx + 4, ry + 2, { color: P.frame });
      continue;
    }
    const q = ln.q;
    const row = { x: lx + 2, y: ry, w: QLIST_W - 4, h: QROW, i: ln.i };
    this.rects.quests.push(row);
    if (ln.i === this.questIndex) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
    const a = ctx.globalAlpha;
    if (q.state !== 'active') ctx.globalAlpha = 0.6;
    let tx = row.x + 3;
    if (q.state === 'done') {
      drawCheck(ctx, tx, row.y + 2, true);
      tx += 9;
    } else if (q.state === 'failed') {
      drawCross(ctx, tx, row.y + 2);
      tx += 9;
    } else if (q.kind === 'story') {
      drawStoryMark(ctx, tx, row.y + 2);
      tx += 8;
    }
    const urgent = q.state === 'active' && q.daysLeft != null && q.daysLeft <= 1;
    drawText(ctx, fit(q.title, row.x + row.w - 3 - tx), tx, row.y + 2, { color: urgent ? BAD : P.text });
    ctx.globalAlpha = a;
  }
  if (lines.length > rows) {
    if (this.questScroll > 0) drawText(ctx, '\u25b2', lx + QLIST_W - 8, ly - 8, { color: P.frame });
    if (this.questScroll + rows < lines.length) drawText(ctx, '\u25bc', lx + QLIST_W - 8, ly + lh + 1, { color: P.frame });
  }

  // right column: the selected quest
  const q = list[this.questIndex];
  const dx = lx + QLIST_W + 6;
  const dw = x + PW - 12 - dx;
  drawPanel(ctx, dx, ly, dw, lh, 'paper');
  if (!q) return;
  const tw = dw - 10;
  let cy = ly + 4;
  const titleLines = wrap(q.title, tw).slice(0, 2);
  titleLines.forEach((l, i) => drawText(ctx, l, dx + 5, cy + i * LINE_HEIGHT, { color: P.frame }));
  cy += titleLines.length * LINE_HEIGHT + 1;
  const sub = [KIND_NAMES[q.kind] || 'Quest', q.giverName].filter(Boolean).join(' - ');
  drawText(ctx, fit(sub, tw), dx + 5, cy, { color: P.textSoft });
  cy += 10;
  if (q.state === 'failed') {
    drawText(ctx, 'Failed - time ran out.', dx + 5, cy, { color: BAD });
    cy += 10;
  } else if (q.state === 'done') {
    drawText(ctx, 'Completed', dx + 5, cy, { color: GOOD });
    cy += 10;
  } else if (q.due || q.daysLeft != null) {
    const left = q.daysLeft != null ? (q.daysLeft <= 0 ? 'last day!' : q.daysLeft === 1 ? '1 day left' : `${q.daysLeft} days left`) : '';
    const dueText = [q.due ? `Due ${q.due}` : '', left].filter(Boolean).join(', ');
    drawText(ctx, fit(dueText, tw), dx + 5, cy, { color: q.daysLeft != null && q.daysLeft <= 1 ? BAD : P.text });
    cy += 10;
  }
  const bottom = ly + lh - (q.reward ? 14 : 4);
  if (q.desc) {
    const room = Math.max(1, Math.min(4, Math.floor((bottom - cy - Math.max(1, q.objectives.length) * 15) / LINE_HEIGHT)));
    const dl = wrap(q.desc, tw);
    const shown = dl.slice(0, room);
    if (dl.length > room) shown[room - 1] = fit(`${shown[room - 1]}...`, tw);
    shown.forEach((l, i) => drawText(ctx, l, dx + 5, cy + 1 + i * LINE_HEIGHT, { color: P.text }));
    cy += shown.length * LINE_HEIGHT + 4;
  }
  // objectives: tick/box, label, count, small bar
  for (const o of q.objectives) {
    if (cy + 13 > bottom) {
      drawText(ctx, '...', dx + 5, cy, { color: P.textSoft });
      break;
    }
    drawCheck(ctx, dx + 5, cy + 1, o.done);
    const count = o.n > 1 ? `${Math.min(o.have, o.n)}/${o.n}` : '';
    const cw = count ? measure(count) + 4 : 0;
    drawText(ctx, fit(o.label || 'Objective', tw - 10 - cw), dx + 14, cy, { color: o.done ? GOOD : P.text });
    if (count) drawText(ctx, count, dx + dw - 5, cy, { color: o.done ? GOOD : P.text, align: 'right' });
    if (o.n > 1 && !o.done) {
      const bw = tw - 10;
      ctx.fillStyle = EMPTY;
      ctx.fillRect(dx + 14, cy + 9, bw, 2);
      ctx.fillStyle = GOOD;
      ctx.fillRect(dx + 14, cy + 9, Math.round(bw * Math.max(0, Math.min(1, o.have / o.n))), 2);
    }
    cy += 14;
  }
  if (q.reward) drawText(ctx, fit(`Reward: ${q.reward}`, tw), dx + 5, ly + lh - 11, { color: q.state === 'active' ? P.goldDark : P.textSoft });
};

InventoryScene.prototype.renderLog = function renderLog(ctx, x, y) {
  const rows = this.logRows;
  const lx = x + 12;
  const lw = PW - 24;
  const ly = y + 20;
  const fishDone = rows.find((r) => r.kind === 'head' && r.label === 'Fish');
  const forDone = rows.find((r) => r.kind === 'head' && r.label === 'Forage');
  drawText(ctx, 'Log', lx + 2, y + 9, { color: P.frame });
  drawText(ctx, `Fish ${fishDone.done}/${fishDone.total}   Forage ${forDone.done}/${forDone.total}`, lx + 2 + measure('Log') + 8, y + 9, { color: P.textSoft });
  drawPanel(ctx, lx, ly, lw, LOG_ROW * LOG_ROWS + 4, 'slot');
  this.logScroll = Math.max(0, Math.min(this.logScroll, Math.max(0, rows.length - LOG_ROWS)));
  for (let k = 0; k < LOG_ROWS; k++) {
    const r = rows[this.logScroll + k];
    if (!r) break;
    const ry = ly + 2 + k * LOG_ROW;
    if (r.kind === 'head') {
      drawText(ctx, r.label, lx + 6, ry + 6, { color: P.frame });
      drawText(ctx, `${r.done}/${r.total}`, lx + lw - 8, ry + 6, { color: r.done >= r.total ? GOOD : P.textSoft, align: 'right' });
      ctx.fillStyle = P.frame;
      ctx.fillRect(lx + 6 + measure(r.label) + 4, ry + 9, Math.max(0, lw - 60 - measure(r.label)), 1);
      continue;
    }
    const known = r.count > 0;
    if (known && getItem(r.id)) drawItemIcon(ctx, r.id, lx + 6, ry + 1);
    else {
      drawPanel(ctx, lx + 6, ry + 1, 16, 16, 'paper');
      drawText(ctx, '?', lx + 12, ry + 6, { color: P.textSoft });
    }
    const hint = !known && r.kind === 'legend' ? wrap(r.hint, lw - 36).slice(0, 2) : null; // Phase 4: a hint may need two lines
    if (hint) hint.forEach((l, i) => drawText(ctx, l, lx + 26, ry + (hint.length > 1 ? 1 : 6) + i * (LINE_HEIGHT - 1), { color: P.textSoft }));
    else drawText(ctx, known ? fit(r.name, lw - 120) : '???', lx + 26, ry + 6, { color: known ? P.text : P.textSoft });
    if (known) {
      const right = r.kind === 'legend' ? `${r.biggest} cm` : r.kind === 'fish'
        ? `${r.count} caught${r.biggest != null ? `, best ${r.biggest} cm` : ''}`
        : `${r.count} found`;
      drawText(ctx, fit(right, 112), lx + lw - 8, ry + 6, { color: P.textSoft, align: 'right' });
    }
  }
  if (rows.length > LOG_ROWS) {
    if (this.logScroll > 0) drawText(ctx, '\u25b2', lx + lw + 1, ly + 4, { color: P.frame });
    if (this.logScroll + LOG_ROWS < rows.length) drawText(ctx, '\u25bc', lx + lw + 1, ly + LOG_ROW * LOG_ROWS - 6, { color: P.frame });
  }
};

InventoryScene.prototype.renderSkills = function renderSkills(ctx, x, y) {
  const list = this.skills;
  const lx = x + 12;
  const lw = PW - 24;
  const ly = y + 20;
  drawText(ctx, 'Skills', lx + 2, y + 9, { color: P.frame });
  this.rects.skills = [];
  const rows = Math.max(1, Math.min(5, list.length));
  drawPanel(ctx, lx, ly, lw, SKROW * rows + 4, 'slot');
  if (!list.length) {
    drawText(ctx, 'No skills yet.', lx + lw / 2, ly + 10, { color: P.textSoft, align: 'center' });
    return;
  }
  const total = list.reduce((a, r) => a + r.level, 0);
  drawText(ctx, `Total level ${total}`, lx + 2 + measure('Skills') + 8, y + 9, { color: P.textSoft });
  this.skillIndex = Math.max(0, Math.min(this.skillIndex, list.length - 1));
  for (let i = 0; i < rows; i++) {
    const r = list[i];
    const row = { x: lx + 2, y: ly + 2 + i * SKROW, w: lw - 4, h: SKROW, i };
    this.rects.skills.push(row);
    if (i === this.skillIndex) drawPanel(ctx, row.x, row.y, row.w, row.h, 'select');
    drawText(ctx, r.name, row.x + 4, row.y + 3, { color: P.frame });
    drawText(ctx, r.level >= MAX_LEVEL ? `Level ${r.level} (max)` : `Level ${r.level}`, row.x + row.w - 4, row.y + 3, { color: r.level >= MAX_LEVEL ? GOOD : P.text, align: 'right' });
    // XP bar from this level's threshold to the next
    const bw = 120;
    const by = row.y + 12;
    drawPanel(ctx, row.x + 4, by, bw, 8, 'paper');
    const prev = r.level > 0 ? XP_TABLE[r.level - 1] || 0 : 0;
    const next = r.nextXp;
    const pct = next == null || r.level >= MAX_LEVEL ? 1 : next > prev ? Math.max(0, Math.min(1, (r.xp - prev) / (next - prev))) : 0;
    ctx.fillStyle = next == null || r.level >= MAX_LEVEL ? P.gold : GOOD;
    ctx.fillRect(row.x + 6, by + 2, Math.max(0, Math.round((bw - 4) * pct)), 4);
    const xpText = next == null || r.level >= MAX_LEVEL ? `${Math.round(r.xp)} xp` : `${Math.round(r.xp)}/${Math.round(next)} xp`;
    drawText(ctx, fit(xpText, row.w - bw - 16), row.x + bw + 10, by, { color: P.textSoft });
    if (r.perLevel) drawText(ctx, fit(`Each level: ${r.perLevel}`, row.w - 8), row.x + 4, row.y + 21, { color: P.textSoft });
  }
  // the selected skill's milestone perks under the list
  const sel = list[this.skillIndex];
  const py = ly + SKROW * rows + 8;
  (sel?.perks || []).slice(0, 2).forEach((p, j) => {
    const yy = py + j * LINE_HEIGHT;
    if (yy > y + PH - 10) return;
    drawCheck(ctx, lx + 2, yy + 1, p.got);
    drawText(ctx, fit(`Lv ${p.level}: ${p.text}`, lw - 12), lx + 12, yy, { color: p.got ? P.text : P.textSoft });
  });
};

/** "Def 3, Speed +5%, Crit +10%..." from world.gearStats(); '' when nothing is worn. */
function gearSummary(g) {
  if (!g) return '';
  const parts = [];
  const n = (v) => (Number.isFinite(v) ? v : 0);
  if (n(g.defense)) parts.push(`Def +${n(g.defense)}`);
  if (n(g.hp)) parts.push(`Health +${n(g.hp)}`);
  if (n(g.speed)) parts.push(`Speed +${Math.round(n(g.speed) * 100)}%`);
  if (n(g.crit)) parts.push(`Crit +${Math.round(n(g.crit) * 100)}%`);
  if (n(g.light)) parts.push('Light');
  if (n(g.regen)) parts.push('Mending');
  return parts.join(', ');
}

/** Faint outline of boots or a ring in an empty gear slot (10x10). */
function drawGearGhost(ctx, x, y, kind) {
  ctx.fillStyle = EMPTY;
  if (kind === 'boots') {
    ctx.fillRect(x + 1, y + 1, 3, 6);
    ctx.fillRect(x + 1, y + 7, 7, 2);
    ctx.fillRect(x + 6, y + 6, 2, 1);
  } else {
    ctx.fillRect(x + 3, y + 3, 4, 1);
    ctx.fillRect(x + 3, y + 8, 4, 1);
    ctx.fillRect(x + 2, y + 4, 1, 4);
    ctx.fillRect(x + 7, y + 4, 1, 4);
    ctx.fillRect(x + 4, y + 1, 2, 2);
  }
}

/** Trim text to a pixel width with a trailing '...'. */
function fit(text, w) {
  if (measure(text) <= w) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}...`) > w) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

/** 7x6 heart. */
function drawHeart(ctx, x, y, full) {
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  ctx.fillStyle = full ? '#d8504a' : EMPTY;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
  if (full) {
    ctx.fillStyle = '#f39a8e';
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }
}

/** 7x6 tick (talked today). */
function drawCheck(ctx, x, y, on) {
  const rows = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
  ctx.fillStyle = on ? GOOD : EMPTY;
  rows.forEach((r, j) => {
    for (let i = 0; i < 7; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}

/** 6x6 red cross (failed quest). */
function drawCross(ctx, x, y) {
  ctx.fillStyle = BAD;
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(x + i, y + i, 1, 1);
    ctx.fillRect(x + 5 - i, y + i, 1, 1);
  }
}

/** 5x7 little lantern marking main-story quests. */
function drawStoryMark(ctx, x, y) {
  ctx.fillStyle = P.outline;
  ctx.fillRect(x + 2, y, 1, 1);
  ctx.fillRect(x, y + 1, 5, 1);
  ctx.fillRect(x, y + 6, 5, 1);
  ctx.fillRect(x, y + 2, 1, 4);
  ctx.fillRect(x + 4, y + 2, 1, 4);
  ctx.fillStyle = '#ffd36b';
  ctx.fillRect(x + 1, y + 2, 3, 4);
}

/** 5x5 gift box dot (given this week). */
function drawGiftDot(ctx, x, y, on) {
  if (!on) {
    ctx.fillStyle = EMPTY;
    ctx.fillRect(x, y + 1, 5, 1);
    ctx.fillRect(x, y + 4, 5, 1);
    ctx.fillRect(x, y + 1, 1, 4);
    ctx.fillRect(x + 4, y + 1, 1, 4);
    return;
  }
  ctx.fillStyle = P.gold;
  ctx.fillRect(x, y + 1, 5, 4);
  ctx.fillStyle = '#d8504a';
  ctx.fillRect(x + 2, y, 1, 5);
  ctx.fillRect(x, y + 2, 5, 1);
}

/** Little waste bin glyph (10x12); lid lifts while holding something. */
function drawBin(ctx, x, y, open) {
  const f = (c, a, b, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  f(P.outline, 1, 3, 8, 9);
  f(P.metal, 2, 4, 6, 7);
  f(P.metalDark, 3, 5, 1, 5);
  f(P.metalDark, 6, 5, 1, 5);
  const lift = open ? -2 : 0;
  f(P.outline, 0, 1 + lift, 10, 2);
  f(P.metalDark, 1, 1 + lift, 8, 1);
  f(P.outline, 4, lift, 2, 1);
}

// ---- P2-E: icon tab bar -----------------------------------------------------------------------------

/** Tab widths: the open tab shows icon + name, the others an icon (pure; tests check it fits the panel). */
export function tabLayout(tabs, openKey, panelW) {
  const open = tabs.find((t) => t.key === openKey) || tabs[0];
  const onW = (open ? measure(open.label) : 0) + 22;
  const n = tabs.length;
  const room = panelW - 16 - onW - 2 * (n - 1);
  const offW = Math.max(13, Math.min(22, Math.floor(room / Math.max(1, n - 1))));
  const total = onW + offW * (n - 1) + 2 * (n - 1);
  return { onW, offW, total, left: Math.max(4, Math.min(10, panelW - 6 - total)) };
}

/** 9x9 tab glyphs: bag, hammer, heart, scroll, fish, star (anything else: a dot). */
function drawTabIcon(ctx, key, x, y, on) {
  const ink = on ? P.frame : '#e9d7b0';
  const f = (c, a, b, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, w, h);
  };
  switch (key) {
    case 'items': // satchel with a buckled flap
      pattern(ctx, x, y, BAG, { '#': ink, f: on ? '#a8693a' : '#9c6b43', b: on ? '#c98b4a' : '#bd8858', g: P.gold });
      break;
    case 'crafting': // hammer
      f(ink, 1, 1, 6, 3); f(on ? '#9aa3ad' : '#c9cfd6', 2, 2, 4, 1); f(ink, 4, 4, 2, 5); f(on ? '#9c6b43' : '#c4955f', 4, 5, 1, 3);
      break;
    case 'villagers': // heart
      f(ink, 1, 1, 3, 1); f(ink, 5, 1, 3, 1); f(ink, 0, 2, 9, 3); f(ink, 1, 5, 7, 1); f(ink, 2, 6, 5, 1); f(ink, 3, 7, 3, 1); f(ink, 4, 8, 1, 1);
      f('#e8506a', 1, 2, 3, 2); f('#e8506a', 5, 2, 3, 2); f('#e8506a', 1, 4, 7, 1); f('#e8506a', 2, 5, 5, 1); f('#e8506a', 3, 6, 3, 1); f('#ffd0d8', 2, 2, 1, 1);
      break;
    case 'quests': // scroll
      f(ink, 1, 0, 7, 9); f(on ? P.parchment : '#f4e6c6', 2, 1, 5, 7); f(ink, 3, 2, 3, 1); f(ink, 3, 4, 3, 1); f(ink, 3, 6, 2, 1);
      break;
    case 'log': // fish
      pattern(ctx, x, y, FISH_ICON, { '#': ink, b: '#6a9ae0', l: '#9fc3f0', e: P.outline });
      break;
    case 'skills': // star
      f(ink, 4, 0, 1, 2); f(ink, 0, 2, 9, 2); f(ink, 1, 4, 7, 2); f(ink, 1, 6, 3, 2); f(ink, 5, 6, 3, 2); f(ink, 0, 8, 2, 1); f(ink, 7, 8, 2, 1);
      f(P.gold, 4, 1, 1, 2); f(P.gold, 1, 3, 7, 1); f(P.gold, 2, 4, 5, 1); f(P.gold, 2, 5, 2, 2); f(P.gold, 5, 5, 2, 2);
      break;
    default:
      f(ink, 3, 3, 3, 3);
  }
}

const BAG = ['...###...', '..#...#..', '.#######.', '#fffffff#', '#fffgfff#', '#bbbbbbb#', '#bbbbbbb#', '#bbbbbbb#', '.#######.'];
const FISH_ICON = ['.........', '..####..#', '.#llll##.', '#ebbbbb#.', '#bbbbbb#.', '.#bbbb##.', '..####..#'];

/** Paints a character grid: each letter maps to a colour, '.' is clear. */
function pattern(ctx, x, y, rows, colours) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const col = colours[row[c]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
}

/** Two little stacked bars, longest first (the Sort button's glyph). */
function drawSortIcon(ctx, x, y) {
  ctx.fillStyle = P.frame;
  ctx.fillRect(x, y, 7, 2);
  ctx.fillRect(x, y + 3, 5, 2);
  ctx.fillRect(x, y + 6, 3, 2);
}
