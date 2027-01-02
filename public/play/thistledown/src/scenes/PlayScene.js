import { World, HOTBAR_SIZE } from '../world/World.js';
import { MapRenderer } from '../gfx/MapRenderer.js';
import { findTarget, runInteraction, labelFor, bubbleAnchor, talkToVillager, placeFurniture } from '../world/interactions.js';
import { giftable } from '../systems/Relationships.js';
import { drawBeltItem } from '../gfx/industry.js';
import * as animalArt from '../gfx/animals.js';
import * as monsterArt from '../gfx/monsters.js';
import * as combatArt from '../gfx/combat.js';
import { LiftScene } from './LiftScene.js';
import { SKILLS } from '../data/skills.js';
import { FishingScene } from './FishingScene.js';
import { AnimalScene } from './AnimalScene.js';
import { drawRobot, drawDroneOver, drawDroneShadow, drawCacheMarker, ROBOT_SHADOW } from '../gfx/robots.js';
import { RobotScene } from './RobotScene.js';
import { useItem, harvestAt, pickUp } from '../world/actions.js';
import { HUD } from '../ui/HUD.js';
import { drawPromptBubble } from '../ui/frame.js';
import { drawText } from '../gfx/font.js';
import { soilSprite, cropSprite } from '../gfx/crops.js';
import { Atmosphere } from '../gfx/atmosphere.js';
import { clamp, TILE } from '../core/util.js';
import { ITEMS } from '../data/items.js';
import { PauseScene } from './PauseScene.js';
import { WorldMapScene } from './WorldMapScene.js';
import { DialogueScene } from './DialogueScene.js';
import { InventoryScene } from './InventoryScene.js';
import { ShippingSummaryScene } from './ShippingSummaryScene.js';
import { ConfirmScene } from './ConfirmScene.js';
import { ResultsScene } from './ResultsScene.js'; // M6
import { animalSfx } from '../audio/AudioDirector.js'; // M8
import * as juice from '../gfx/juice.js'; // game feel: debris, pops, sparkles, hearts, hit-stop, shake
import { P } from '../gfx/palette.js';
import { VillagerChat } from '../systems/VillagerChat.js'; // Phase 2
import { drawCrow, drawScarecrowReach } from '../gfx/orchardSprites.js'; // Phase 3
import { PhoneScene } from './PhoneScene.js'; // Phase 2 modern touches: the pocket phone (also the laptop and the kiosk payphone)
import { installModernLights } from '../gfx/modernSprites.js';
installModernLights(Atmosphere); // Phase 2: the LED floor lamp lights its room like the other home lamps
import { drawDeepUnder, deepActors, drawBlasts, deepLights, installDeepLights } from '../gfx/deepSprites.js'; // Phase 3 mines
installDeepLights(Atmosphere);
import { nightActors, drawNightSights, installNightLights } from '../gfx/nightSprites.js'; // Phase 4 night events and evening sights
installNightLights(Atmosphere);

const HOTBAR_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const TOOL_DUR = { hoe: 0.34, axe: 0.36, pickaxe: 0.36, scythe: 0.26, watering_can: 0.42 };

/** The game world: player control, camera, time, tools, warps, interactions, HUD, saving. */
export class PlayScene {
  constructor(game, { slot, state, profile = null } = {}) {
    this.game = game;
    this.opaque = true;
    this.slot = slot;
    this.world = new World(game);
    this.renderer = new MapRenderer();
    this.hud = new HUD(game);
    this.atmos = new Atmosphere();
    this.cam = { x: 0, y: 0 };
    this.target = null;
    this.targetCrop = null;
    this.warpLock = true; // set until the player steps off any warp they arrived on
    this.time = 0;
    this.sleeping = false;
    this.warnedTired = false;
    this.offs = [
      game.bus.on('item:gained', ({ id, qty }) => this.hud.notifyItem?.(id, qty)),
      game.bus.on('item:overflow', () => game.toast('Your bag is full.')),
      game.bus.on('quest:done', (e) => !this.sleeping && game.toast(`Quest complete: ${e.title}`, 3)),
      game.bus.on('skill:level', (u) => game.toast(`${SKILLS[u.skill].name} level ${u.level}!${u.recipes.length ? ' New recipe.' : ''}`, 3)), // M5
      // M6: festival intros and results wait until the play scene is on top; flagged maps rebuild in place
      game.bus.on('story:dialogue', (e) => this.pendingUI.push(() => this.showDialogue(e.lines, e.speaker))),
      game.bus.on('festival:results', (b) => this.pendingUI.push(() => game.push(new ResultsScene(game, b)))),
      game.bus.on('achievement', (e) => this.pendingUI.push(() => game.toast(`Achievement: ${e.name}${e.gold ? ` (+${e.gold}g)` : ''}`, 3.2))), // M7
      game.bus.on('item:crafted', (e) => this.world.noteCrafted?.(e.id)),
      game.bus.on('quest:new', (e) => this.pendingUI.push(() => game.toast(`${e.hidden ? 'Discovered' : 'New quest'}: ${e.title}`, 3))),
      game.bus.on('map:rebuilt', ({ map }) => {
        this.renderer.prepare(map);
      }),
      // game feel (gfx/juice.js): effects freeze under menus (only the top scene updates) and clear on map change
      game.bus.on('map:enter', () => juice.clearJuice(this.juice)),
      game.bus.on('player:hurt', () => this.impact(juice.HIT_STOP, 2.5)),
      game.bus.on('deep:blast', (e) => this.blastFx(e)), // Phase 3 bombs
      game.bus.on('map:enter', ({ map }) => { // Phase 3: a special mine floor says what it is
        if (!map.special) return;
        this.hud.showLocation(map.name);
        game.toast(map.special.hint, 3);
      }),
      game.bus.on('gift:given', (e) => this.giftFx(e)),
      game.bus.on('skill:level', () => !this.sleeping && this.sparkleBurst(P.gold, 8)),
      game.bus.on('achievement', (e) => this.pendingUI.push(() => {
        this.sparkleBurst(P.gold, 12);
        if (e.gold) this.goldFx(e.gold);
      })),
      game.bus.on('quest:done', (e) => {
        const gold = !this.sleeping && this.world.quests?.def?.(e.id)?.reward?.gold;
        if (gold) this.goldFx(gold);
      }),
    ];
    this.pendingUI = [];
    this.juice = juice.createJuice();

    let relocated = false;
    if (state) relocated = this.world.load(state).relocated;
    else this.world.newGame(profile); // M7: the character creator's profile
    this.renderer.season = this.world.season;
    this.renderer.prepare(this.world.map);
    this.snapCamera();
    this.hud.showLocation(this.world.map.name);
    if (relocated) game.toast('Your save pointed somewhere that no longer exists - moved to a safe spot.', 3.5);
    if (state?.migratedFrom === 1) game.toast('Save upgraded: your starter tools are in your bag.', 3.5);
    if (!state && slot) this.save(true); // a new game occupies its slot immediately

    // Debug/test hooks
    window.__th = { scene: this, world: this.world, teleport: (map, spawn) => this.warpTo(map, spawn) };
  }

  exit() {
    for (const off of this.offs) off?.();
  }

  get player() {
    return this.world.player;
  }

  // ---- camera -------------------------------------------------------------
  cameraTarget() {
    const map = this.world.map;
    const vw = this.game.width;
    const vh = this.game.height;
    const tx = map.pixelW <= vw ? -(vw - map.pixelW) / 2 : clamp(this.player.x - vw / 2, 0, map.pixelW - vw);
    const ty = map.pixelH <= vh ? -(vh - map.pixelH) / 2 : clamp(this.player.y - 14 - vh / 2, 0, map.pixelH - vh);
    return { x: tx, y: ty };
  }

  snapCamera() {
    this.cam = this.cameraTarget();
  }

  resize() {
    this.snapCamera();
  }

  // ---- flow ---------------------------------------------------------------
  update(dt, { blocked }) {
    this.time += dt;
    if (this.pendingUI.length && !blocked && this.game.top === this && !this.game.busy) this.pendingUI.shift()(); // M6
    this.hud.update(dt);
    const w = this.world;
    this.atmos.update(dt, { weather: w.weather.today, season: w.season, indoor: w.map.indoor || !!w.map.mine, viewW: this.game.width, viewH: this.game.height });
    const input = this.game.input;
    // hit-stop: the player, monsters, effects and camera hold for a few frames; the clock keeps exact time
    const simDt = juice.tickHitStop(this.juice, dt);
    juice.updateJuice(this.juice, simDt, { target: { x: this.player.x, y: this.player.y - 14 } });

    if (!blocked && !this.sleeping) {
      const t = w.tick(dt);
      if (t.passedOut) {
        this.sleep(true);
        return;
      }
      if (w.updateCombat(simDt).collapsed) {
        this.collapse();
        return;
      }
      if (input.pressed('pause')) {
        this.game.push(new PauseScene(this.game, this));
        return;
      }
      if (input.pressed('map')) {
        this.game.push(new WorldMapScene(this.game, w));
        return;
      }
      if (input.pressed('inventory')) {
        this.game.push(new InventoryScene(this.game, w, { tab: 'items' }));
        return;
      }
      this.updateHotbar(input);
    } else {
      w.playTime += 0; // time stands still under menus
    }

    const locked = blocked || this.sleeping;
    w.updateNpcs();
    if (!locked) (this.chat ||= new VillagerChat()).update(simDt, w, { x: this.cam.x, y: this.cam.y, w: this.game.width, h: this.game.height }); // Phase 2: villager-to-villager bubbles
    w.robots.render(w.minuteAcc || 0);
    w.farmLifeRender();
    w.minesRender();
    if (w.map.id === 'farm') {
      w.factoryRender(w.minuteAcc || 0);
      w.spaceRender();
    }
    this.player.update(simDt, locked ? null : input, w.map);
    this.findTargets(locked);

    if (!locked && !this.player.action) {
      if (input.pressed('interact') || input.mouse.rightClicked) {
        if (this.interact()) return;
      }
      if (input.mouse.clicked) {
        const slot = this.hud.hotbarHit?.(input.mouse.x, input.mouse.y);
        if (slot != null && slot >= 0) this.world.hotbar = slot;
        else this.useHeld();
      } else if (input.pressed('use')) this.useHeld();
    }
    if (!locked) this.checkWarps();

    if (!this.warnedTired && this.player.energy <= 0) {
      this.warnedTired = true;
      this.game.toast("You're exhausted. Head home and rest.", 3);
    }

    const ct = this.cameraTarget();
    const k = 1 - Math.exp(-simDt * 12);
    this.cam.x += (ct.x - this.cam.x) * k;
    this.cam.y += (ct.y - this.cam.y) * k;
  }

  updateHotbar(input) {
    const w = this.world;
    HOTBAR_KEYS.forEach((code, i) => {
      if (input.codePressed(code)) w.hotbar = i;
    });
    let step = input.mouse.wheel;
    if (input.pressed('hotbarNext')) step += 1;
    if (input.pressed('hotbarPrev')) step -= 1;
    if (step) w.hotbar = (((w.hotbar + Math.sign(step)) % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
  }

  findTargets(locked) {
    const w = this.world;
    this.targetNpc = locked ? null : w.npcs.facing(w.map.id, this.player.probe());
    this.targetRobot = locked || this.targetNpc ? null : this.robotInFront();
    this.targetAnimal = locked || this.targetNpc || this.targetRobot ? null : this.animalInFront(); // M4
    this.target = locked || this.targetNpc || this.targetRobot || this.targetAnimal ? null : findTarget(w.map, this.player);
    this.targetCrop = null;
    if (locked || this.targetNpc || this.targetRobot || this.targetAnimal) return;
    const t = w.targetTile();
    const soil = w.farming.soilAt(w.map.id, t.x, t.y);
    if (soil?.crop?.ready) this.targetCrop = t;
  }

  /** Interact button: harvest a ready crop, else the object in front. Returns true if something happened. */
  interact() {
    const w = this.world;
    if (this.targetNpc) {
      talkToVillager(this, this.targetNpc);
      return true;
    }
    if (this.targetRobot) {
      this.game.push(new RobotScene(this.game, w, { robotId: this.targetRobot.id }));
      return true;
    }
    if (this.targetAnimal) {
      const a = this.targetAnimal;
      w.animalCommand(a.id, 'pet');
      const cry = animalSfx(a.type);
      if (cry) this.game.sfx?.(cry); // M8
      this.game.push(new AnimalScene(this.game, w, a.id));
      return true;
    }
    if (this.targetCrop) {
      const r = harvestAt(w, w.map, this.targetCrop.x, this.targetCrop.y);
      if (r.harvested) this.harvestFx(r.harvested, this.targetCrop);
      if (r.msg) this.game.toast(r.msg);
      return true;
    }
    if (this.target) {
      runInteraction(this, this.target);
      return true;
    }
    return false;
  }

  /** Robot just in front of the player (farm only). */
  animalInFront() {
    const p = this.player.probe();
    let best = null;
    let bestD = 12;
    for (const a of this.world.animalsIn(this.world.map.id)) {
      const d = Math.hypot(a.x - p.x, a.y - 4 - p.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  robotInFront() {
    const p = this.player.probe();
    let best = null;
    let bestD = 11;
    for (const r of this.world.robotsOnMap(this.world.map.id)) {
      const d = Math.hypot(r.x - p.x, r.y - 4 - p.y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  useHeld() {
    const w = this.world;
    const stack = w.heldStack;
    if (!stack) return;
    const t = w.targetTile();
    const item = ITEMS[stack.id];
    // Axe or pickaxe on something you placed picks it back up.
    if (item?.tool === 'axe' || item?.tool === 'pickaxe') {
      const obj = w.mapState.objectAt(w.map, t.x, t.y);
      if (obj?.placed && obj.type !== 'giant_crop' && obj.type !== 'fruit_tree') {
        const r = pickUp(w, w.map, obj);
        this.player.swing(stack.id, TOOL_DUR[item.tool]);
        if (r?.msg) this.game.toast(r.msg);
        return;
      }
    }
    if (item?.weapon) {
      const before = w.fx?.length || 0;
      const a = w.attack();
      if (a) this.player.swing(stack.id, a.dur);
      if (a) this.game.sfx?.(a.hits ? 'hit_monster' : 'sword_swing'); // M8
      if (a?.hits && w.fx?.slice(before).some((f) => f.crit)) this.impact(juice.HIT_STOP_CRIT, 2.5);
      return;
    }
    const r = useItem(w, w.map, w.hotbar, t.x, t.y);
    if (r.farmLink) return this.openFarmLink();
    if (r.phone) return this.openPhone(); // Phase 2: the pocket phone
    if (r.furniture) return placeFurniture(this, r.furniture); // M7
    if (r.ok && item?.category === 'seed') this.game.sfx?.('plant'); // M8
    else if (r.ok && r.placed) this.game.sfx?.('place');
    if (r.fishing) {
      this.player.swing('fishing_rod', 0.3);
      this.game.push(new FishingScene(this.game, w, r.fishing));
      return;
    }
    if (r.eat) {
      this.offerEat(stack);
      return;
    }
    if (r.anim) this.player.swing(r.anim === item?.tool ? stack.id : r.anim, TOOL_DUR[r.anim] || 0.32); // tier colours (M5)
    if (r.msg) this.game.toast(r.msg, 2.6);
    if (r.ok && r.anim) this.game.bus.emit('tool:used', { tool: r.anim, result: r });
    if (r.ok) this.toolFx(r, t, item);
    if (r.ok && r.modernTiles) for (const m of r.modernTiles) this.toolFx(m.r, m, item); // Phase 2: a cordless tool's other tiles
  }

  // ---- game feel (gfx/juice.js) -------------------------------------------------
  /** Hit-stop plus a small shake (the shake obeys Settings > Screen shake). */
  impact(stop, shake, delay = 0) {
    juice.impact(this.juice, stop, shake, this.game.settings?.data?.screenShake !== false, { delay });
  }

  /** Debris, pops and impacts for a tool use that worked. Visual only: the result is already applied. */
  toolFx(r, t, item) {
    const x = t.x * TILE + 8;
    const y = t.y * TILE + 12;
    const delay = (TOOL_DUR[r.anim] || 0.32) * 0.45; // land the debris on the swing's down-stroke
    const j = this.juice;
    if (r.planted) juice.burst(j, 'dirt', x, y, { n: 3 });
    if (r.harvested) this.harvestFx(r.harvested, t, delay);
    const obj = r.broke || r.hit;
    if (r.anim === 'hoe' && !r.bonk) juice.burst(j, 'dirt', x, y, { delay });
    else if (r.anim === 'watering_can') juice.burst(j, 'water', x, y, { delay, n: r.sound === 'refill' ? 5 : 7 });
    else if (r.anim === 'scythe' && (r.broke || r.harvested)) juice.burst(j, 'leaf', x, y - 2, { delay: delay * 0.5 });
    else if ((r.anim === 'axe' || r.anim === 'pickaxe') && obj) {
      const woody = r.anim === 'axe' || obj.type === 'mine_crate';
      juice.burst(j, woody ? 'wood' : 'stone', x, y - 4, { delay, n: r.broke ? 9 : 5 });
      if (obj.type?.startsWith('tree_') && r.broke) juice.burst(j, 'leaf', x, y - 14, { delay, n: 8 });
      if (r.broke && obj.data?.ore) juice.sparkles(j, x, y - 6, P.gold, { n: 4, radius: 8, delay });
      const tree = obj.type?.startsWith('tree_');
      if (r.broke && (tree || (r.anim === 'pickaxe' && !woody))) this.impact(juice.HIT_STOP, tree ? 3 : 2, delay);
    }
    if (r.gained?.length && ['milk_pail', 'shears', 'hoe'].includes(r.anim)) {
      for (const [id, qty] of r.gained) this.popToPlayer(id, 0, x, y - 6, qty, delay);
    }
  }

  /** Phase 3: rubble from everything the bomb broke, a short freeze and a shake (the shake obeys Settings). */
  blastFx(e) {
    for (const o of e.broke.slice(0, 14)) juice.burst(this.juice, o.type === 'mine_crate' ? 'wood' : 'stone', o.tx * TILE + 8, o.ty * TILE + 8, { n: 6 });
    this.impact(juice.HIT_STOP_CRIT, 2 + e.r * 0.7);
  }

  popToPlayer(id, quality, x, y, qty = 1, delay = 0) {
    const p = this.player;
    juice.harvestPop(this.juice, id, quality, x, y, p.x, p.y - 14, { n: qty, delay });
  }

  /** The crop's icon pops out of its tile toward you, with a quality sparkle. */
  harvestFx(h, t, delay = 0) {
    this.popToPlayer(h.item, h.quality || 0, t.x * TILE + 8, t.y * TILE + 4, h.qty || 1, delay);
  }

  /** Hearts (or a grey cloud) over the villager who got a gift. */
  giftFx(e) {
    if (e?.drone) return;
    const v = this.world.npcs?.get?.(e?.id);
    if (!v || v.map !== this.world.map.id) return;
    juice.hearts(this.juice, v.x, v.y - 34, e.taste);
  }

  sparkleBurst(color, n) {
    const p = this.player;
    juice.sparkles(this.juice, p.x, p.y - 14, color, { n, radius: 16, rise: 14, life: 0.8 });
    juice.sparkles(this.juice, p.x, p.y - 14, '#ffffff', { n: Math.ceil(n / 3), radius: 10, delay: 0.15 });
  }

  goldFx(gold) {
    const p = this.player;
    juice.floatText(this.juice, `+${gold}g`, p.x, p.y - 30, P.gold);
  }

  offerEat(stack) {
    const item = ITEMS[stack.id];
    const w = this.world;
    const heal = item.heal ?? Math.round((item.energy || 0) * 0.4); // M5: food mends you too
    this.game.push(new ConfirmScene(this.game, {
      title: item.heal ? `Use the ${item.name}? (+${item.heal} health)` : `Eat the ${item.name}? (+${item.energy} energy)`,
      options: [{ label: 'Eat', value: true }, { label: 'No', value: false }],
      onChoose: (v) => {
        if (!v) return;
        if (w.inventory.remove(stack.id, 1) < 1) return;
        this.game.sfx?.('eat'); // M8
        w.player.energy = Math.min(w.player.maxEnergy, w.player.energy + (item.energy || 0));
        w.heal?.(heal);
        if (w.player.energy > 0) this.warnedTired = false;
        if (item.heal) {
          this.game.toast(`+${item.heal} health`);
          return;
        }
        if (item.buff) w.applyBuff(item.buff); // M4 dishes
        this.game.toast(`+${item.energy} energy${item.buff ? ` - ${Object.keys(item.buff).map((k) => ({ speed: 'Light-footed', fishing: 'Steady Hands' })[k]).join(', ')}` : ''}`);
      },
    }));
  }

  checkWarps() {
    const p = this.player;
    const warp = this.world.map.warpAt(p.x, p.y - 3);
    if (!warp) {
      this.warpLock = false;
      return;
    }
    if (this.warpLock) return;
    if (warp.dir && (p.dir !== warp.dir || !p.moving)) return;
    this.warpTo(warp.to, warp.spawn);
  }

  /** M5: damage numbers and hit sparks over the world. */
  drawCombatFx(ctx) {
    for (const f of this.world.fx || []) {
      const sx = Math.round(f.x - this.cam.x);
      const sy = Math.round(f.y - this.cam.y);
      if (f.kind === 'spark') combatArt.drawHitSpark?.(ctx, sx, sy, f.t);
      else combatArt.drawDamageNumber?.(ctx, sx, sy, f.n, f.t, f.crit, f.mine ? 'player' : 'monster');
    }
  }

  /** M5: health ran out in the mines. */
  collapse() {
    if (this.game.busy) return;
    this.game.transition(() => {
      while (this.game.top !== this && this.game.scenes.length > 1) this.game.pop();
      const r = this.world.collapse();
      this.world.enter('clinic', 'entrance');
      this.renderer.prepare(this.world.map);
      this.snapCamera();
      this.showDialogue(r.lines, 'Dr. Ines Willowmere');
    });
  }

  openLift() {
    this.game.push(new LiftScene(this.game, this.world));
  }

  warpTo(mapId, spawn) {
    if (this.game.busy) return;
    if (!this.world.hasMap(mapId)) {
      this.game.toast(`That way is closed (${mapId}).`);
      return;
    }
    this.game.transition(() => {
      const before = this.world.map.id;
      this.world.enter(mapId, spawn);
      this.renderer.prepare(this.world.map);
      this.warpLock = true;
      this.snapCamera();
      if (before !== mapId) this.hud.showLocation(this.world.map.name);
      if (this.game.settings.data.autosave) this.save(true);
    });
  }

  /** End the day (bed, or passing out at 2:00): fade, ledger, new morning in the farmhouse, save. */
  sleep(passedOut = false) {
    this.game.sfx?.('sleep'); // M8
    if (this.sleeping || this.game.busy) return;
    this.sleeping = true;
    const started = this.game.transition(() => {
      while (this.game.top !== this && this.game.scenes.length > 1) this.game.pop();
      const res = this.world.endDay({ passedOut });
      this.renderer.season = this.world.season;
      this.world.enter('farmhouse', 'bed');
      this.renderer.prepare(this.world.map);
      this.warpLock = true;
      this.snapCamera();
      this.game.push(new ShippingSummaryScene(this.game, {
        lines: res.summary.lines,
        total: res.summary.total,
        onDone: () => {
          if (this.game.top instanceof ShippingSummaryScene) this.game.pop();
          this.morning(res);
        },
      }));
    }, { duration: 0.6 });
    if (!started) this.sleeping = false;
  }

  morning(res) {
    this.sleeping = false;
    this.warnedTired = false;
    const w = this.world;
    this.save(true);
    this.hud.showLocation(w.clock.dateLabel());
    const notes = [];
    if (res.passedOut) {
      notes.push('You collapsed from exhaustion last night. A neighbour found you and carried you home.');
      if (res.penalty) notes.push(`You find a note: "Took ${res.penalty}g for the trouble and the doctor's visit. Get some proper sleep! - Clinic"`);
    }
    if (res.seasonChanged) notes.push(`It's the first day of ${w.clock.dateLabel().split(' ')[0]}. Crops from last season have withered.`);
    for (const e of res.events) if (e.kind === 'giant') notes.push('Something enormous grew in the field overnight!');
    notes.push(...(res.notes || [])); // T7: research, quests, wear
    const st = res.energy?.statement;
    if (st) {
      const kwh = (v) => v.toFixed(1);
      notes.push(`Valley Co-op statement: you imported ${kwh(st.imported)} kWh and exported ${kwh(st.exported)} kWh last season.`);
      if (st.bill) notes.push(`Net use ${kwh(st.netKWh)} kWh. ${st.bill}g has been paid from your account.`);
      else if (st.payout) notes.push(`You exported more than you used! ${st.payout}g has been credited for ${kwh(-st.netKWh)} kWh of surplus.`);
      else notes.push('Imports and exports cancelled out exactly. Nothing to pay.');
    }
    if (notes.length) this.showDialogue(notes);
    import('./TodayScene.js').then((m) => m.showTodayCard(this.game, w)).catch(() => {}); // Phase 1: morning "Today" card, after the notes
  }

  /** T6: the handheld Farm Link opens farm screens from anywhere while the relay satellite is up. */
  openFarmLink() {
    const w = this.world;
    if (!w.hasLink()) {
      this.game.toast(w.orbit.activeOf('comms_sat') ? 'No signal: the ground station has no power.' : 'No signal. It needs a Relay CubeSat in orbit.', 2.6);
      return;
    }
    const options = [{ label: 'Energy', value: 'energy' }];
    if (w.robots.list.length) options.push({ label: 'Robots & drones', value: 'robots' });
    if (w.powerSetup().hub) options.push({ label: 'Smart hub', value: 'hub' });
    options.push({ label: 'Ground station', value: 'station' }, { label: 'Close', value: null });
    this.game.push(new ConfirmScene(this.game, {
      title: 'Farm Link - connected',
      options,
      onChoose: async (v) => {
        if (v === 'energy') this.game.push(new (await import('./EnergyDashboardScene.js')).EnergyDashboardScene(this.game, w));
        if (v === 'robots') this.game.push(new RobotScene(this.game, w, { robotId: w.robots.list[0].id }));
        if (v === 'hub') this.game.push(new (await import('./SmartHubScene.js')).SmartHubScene(this.game, w));
        if (v === 'station') this.game.push(new (await import('./GroundStationScene.js')).GroundStationScene(this.game, w));
      },
    }));
  }

  /** Phase 2: the pocket phone (opts.mode 'laptop' / 'payphone' from the laptop desk and the Co-op kiosk). */
  openPhone(opts = {}) {
    this.game.push(new PhoneScene(this.game, this.world, { ...opts, onFarmLink: () => this.openFarmLink() }));
  }

  showDialogue(lines, speaker) {
    this.game.push(new DialogueScene(this.game, { lines, speaker }));
  }

  /** Persist to the active slot. Returns true on success. */
  save(silent = false) {
    if (!this.slot) return false;
    try {
      const state = this.world.serialize();
      const res = this.game.saves.write(this.slot, state, {
        location: this.world.map.name,
        playTime: state.playTime,
        date: this.world.clock.dateLabel(),
        money: this.world.money,
        name: this.world.profileInfo?.name, // M7
        farm: this.world.profileInfo?.farmName,
      });
      if (res && res.ok === false) { // M8: storage full or the read-back failed; the last good save is kept
        this.game.toast(res.msg, 4);
        return false;
      }
      if (!silent) this.game.toast('Game saved');
      this.game.bus.emit('game:saved', { slot: this.slot });
      return true;
    } catch (e) {
      console.error(e);
      this.game.toast('Save failed - storage unavailable or full.', 3);
      return false;
    }
  }

  // ---- render -------------------------------------------------------------
  cropActors(map) {
    const w = this.world;
    const season = w.season;
    const out = [];
    const vw = this.game.width;
    const vh = this.game.height;
    for (const { x, y, soil } of w.farming.soilIn(map.id)) {
      if (!soil.crop) continue;
      const px = x * TILE;
      const py = y * TILE;
      if (px + 16 < this.cam.x || py + 32 < this.cam.y || px > this.cam.x + vw || py - 32 > this.cam.y + vh) continue;
      const spr = cropSprite(soil.crop.id, w.farming.stageFor(soil), { ready: soil.crop.ready, dead: soil.crop.dead, season, cross: soil.crop.cross });
      out.push({
        x: px + 8,
        y: py + 13,
        noShadow: true,
        draw: (ctx, cx, cy) => ctx.drawImage(spr.canvas, Math.round(px + spr.ox - cx), Math.round(py + spr.oy - cy)),
      });
    }
    return out;
  }

  drawSoil(ctx, map, cx, cy) {
    const w = this.world;
    const vw = this.game.width;
    const vh = this.game.height;
    for (const { x, y, soil } of w.farming.soilIn(map.id)) {
      const px = x * TILE - cx;
      const py = y * TILE - cy;
      if (px < -16 || py < -16 || px > vw || py > vh) continue;
      ctx.drawImage(soilSprite({ watered: soil.watered, fert: soil.fert, season: w.season }), px, py);
    }
  }

  drawTargetCursor(ctx) {
    const w = this.world;
    const stack = w.heldStack;
    const item = stack && ITEMS[stack.id];
    if (!item || this.player.action || this.game.busy || this.game.top !== this) return;
    if (!(item.category === 'tool' || item.category === 'seed' || item.category === 'fertilizer' || item.place || item.deep)) return;
    const t = w.targetTile();
    const x = t.x * TILE - Math.round(this.cam.x);
    const y = t.y * TILE - Math.round(this.cam.y);
    if (item.place === 'scarecrow' && w.map.id === 'farm') drawScarecrowReach(ctx, w.mapState.placed.farm, t, this.cam); // Phase 3
    const a = 0.55 + Math.sin(this.time * 5) * 0.2;
    ctx.strokeStyle = `rgba(255,248,220,${a})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  }

  /** Screen shake is only a camera offset for this one frame; the real camera is restored afterwards. */
  render(ctx) {
    const off = juice.shakeOffset(this.juice, this.game.settings?.data?.screenShake !== false && this.game.top === this);
    if (!off.x && !off.y) return this.renderScene(ctx);
    const cam = this.cam;
    this.cam = { x: cam.x + off.x, y: cam.y + off.y };
    try {
      this.renderScene(ctx);
    } finally {
      this.cam = cam;
    }
  }

  renderScene(ctx) {
    const w = this.world;
    const map = w.map;
    const vw = this.game.width;
    const vh = this.game.height;
    if (this.renderer.season !== w.season) this.renderer.season = w.season;
    const t = this.time;
    // ground robots sort with everything; drones leave a shadow here and are drawn over the map afterwards
    const all = w.robotsOnMap(map.id).filter((r) => !r.away);
    const robots = all.map((r) => r.flying
      ? { x: r.x, y: r.y, noShadow: true, draw: (c, cx, cy) => drawDroneShadow(c, r, Math.round(r.x - cx), Math.round(r.y - cy)) }
      : { x: r.x, y: r.y, shadow: ROBOT_SHADOW[r.type] || { rx: 6, ry: 2 }, draw: (c, cx, cy) => drawRobot(c, r, Math.round(r.x - cx), Math.round(r.y - cy), t) });
    const animals = w.animalsIn(map.id).map((a) => ({ x: a.x, y: a.y, shadow: animalArt.ANIMAL_SHADOW?.[a.type] || { rx: 5, ry: 2 }, draw: (c, cx, cy) => animalArt.drawAnimal?.(c, a, Math.round(a.x - cx), Math.round(a.y - cy), t) }));
    const monsters = map.mine ? w.monsters.map((m) => ({ x: m.x, y: m.y, shadow: m.state === 'disguised' ? null : monsterArt.MONSTER_SHADOW?.[m.type] || { rx: 5, ry: 2 }, noShadow: m.state === 'disguised', draw: (c, cx, cy) => monsterArt.drawMonster?.(c, m, Math.round(m.x - cx), Math.round(m.y - cy), t) })) : [];
    const crows = w.crowsOn(map.id, t).map((c) => ({ x: c.x, y: c.fly == null ? c.y : c.y + 400, noShadow: true, draw: (g, cx, cy) => drawCrow(g, c, Math.round(c.x - cx), Math.round(c.y - cy), t) })); // Phase 3: a flying crow is over everything
    const actors = [this.player, ...w.npcs.on(map.id), ...robots, ...animals, ...monsters, ...deepActors(w, t), ...this.cropActors(map), ...nightActors(w, t), ...crows];
    this.renderer.draw(ctx, map, this.cam, vw, vh, this.time, actors, {
      debug: this.game.debug,
      drawUnder: (c, cx, cy) => {
        this.drawSoil(c, map, cx, cy);
        if (map.id === 'farm') for (const k of w.caches) drawCacheMarker(c, k.x * TILE + 8 - cx, k.y * TILE + 8 - cy, t);
        if (map.mine) drawDeepUnder(c, w, cx, cy); // Phase 3: where a lit bomb will reach
      },
      drawFlat: (c, cx, cy) => {
        if (map.id !== 'farm') return;
        const fr = w.minuteAcc || 0;
        for (const [k, it] of Object.entries(w.factory.belts)) {
          const [x, y] = k.split(',').map(Number);
          const fx = it.fromX ?? x;
          const fy = it.fromY ?? y;
          const px = (fx + (x - fx) * fr) * TILE + 8;
          const py = (fy + (y - fy) * fr) * TILE + 8;
          drawBeltItem(c, it.id, Math.round(px - cx), Math.round(py - cy));
        }
      },
    });
    for (const r of all) if (r.flying) drawDroneOver(ctx, r, Math.round(r.x - this.cam.x), Math.round(r.y - this.cam.y), t);
    this.drawTargetCursor(ctx);
    if (map.mine) drawBlasts(ctx, w, this.cam); // Phase 3
    this.drawCombatFx(ctx);
    const onTop = this.game.top === this;
    if (onTop) juice.drawJuice(ctx, this.juice, this.cam, 'world'); // debris sits in the world, under night light

    if (!map.indoor && !map.mine) this.atmos.drawWeather(ctx, this.cam, vw, vh);
    // drawWeather already tints the sky for clouds/rain/fog, so only the time of day darkens here
    const extra = map.mine ? [{ x: this.player.x, y: this.player.y - 8, r: (map.lightR ?? 64) + (w.gearStats?.().light || 0) }, ...deepLights(w)] : null;
    this.atmos.drawLighting(ctx, map, this.cam, vw, vh, map.mine ? map.dark ?? 0.82 : w.clock.darkness(), this.time, extra);
    drawNightSights(ctx, w, this.cam, vw, vh, t, { calm: this.game.settings?.data?.screenShake === false }); // Phase 4: falling stars, ribbons, fireflies
    if (onTop) juice.drawJuice(ctx, this.juice, this.cam, 'over'); // pops, sparkles, hearts and gold stay readable at night
    if (onTop) this.chat?.draw(ctx, this.cam, vw); // Phase 2: villager-to-villager speech bubbles

    if (onTop && this.targetRobot && !this.game.busy) {
      const r = this.targetRobot;
      drawPromptBubble(ctx, Math.round(r.x - this.cam.x), Math.round(r.y - 26 - this.cam.y), this.time);
    } else if (onTop && this.targetAnimal && !this.game.busy) {
      const an = this.targetAnimal;
      drawPromptBubble(ctx, Math.round(an.x - this.cam.x), Math.round(an.y - 22 - this.cam.y), this.time);
    } else if (onTop && this.targetNpc && !this.game.busy) {
      const v = this.targetNpc;
      drawPromptBubble(ctx, Math.round(v.x - this.cam.x), Math.round(v.y - 36 - this.cam.y), this.time);
    } else if (onTop && this.target && !this.game.busy && !this.targetCrop) {
      const a = bubbleAnchor(this.target);
      drawPromptBubble(ctx, a.x - Math.round(this.cam.x), a.y - Math.round(this.cam.y), this.time);
    }
    const npcLabel = this.targetNpc && (w.heldStack && giftable(w.heldStack.id) ? 'Talk / Give' : `Talk to ${this.targetNpc.name}`);
    const prompt = !onTop ? null : this.targetRobot ? { label: `Check ${this.targetRobot.name}` } : this.targetAnimal ? { label: `Pet ${this.targetAnimal.name}` } : npcLabel ? { label: npcLabel } : this.targetCrop ? { label: 'Harvest' } : this.target ? { label: labelFor(this.target.interact) } : null;
    const banner = this.hud.banner;
    if (!onTop) this.hud.banner = null; // menus cover the area the banner slides into
    this.hud.render(ctx, { world: w, prompt });
    this.hud.banner = banner;

    if (this.game.debug) {
      const p = this.player;
      const t = w.targetTile();
      const lines = [
        `FPS ${this.game.fps}  scale ${this.game.scale}x  view ${vw}x${vh}`,
        `${map.id}  px ${p.x.toFixed(1)},${p.y.toFixed(1)}  tile ${Math.floor(p.x / 16)},${Math.floor(p.y / 16)}  ${p.dir}  target ${t.x},${t.y}`,
        `objects ${map.objects.length}  warps ${map.warps.length}  energy ${p.energy}  water ${p.water}  ${w.weather.today}`,
      ];
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(2, 40, 300, lines.length * 10 + 4);
      lines.forEach((l, i) => drawText(ctx, l, 5, 43 + i * 10, { color: '#e8ffe8' }));
    }
  }
}
