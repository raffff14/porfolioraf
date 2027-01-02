// Interaction targeting + a registry of interaction kinds. New kinds (shop, npc, machine…) register
// here without touching the player or the play scene.
import { TILE, pointInRect, rectsOverlap } from '../core/util.js';
import { ConfirmScene } from '../scenes/ConfirmScene.js';
import { ShippingBinScene } from '../scenes/ShippingBinScene.js';
import { ShopScene } from '../scenes/ShopScene.js';
import { ChestScene } from '../scenes/ChestScene.js';
import { CalendarScene } from '../scenes/CalendarScene.js';
import { EnergyDashboardScene } from '../scenes/EnergyDashboardScene.js';
import { SmartHubScene } from '../scenes/SmartHubScene.js';
import { DialogueScene } from '../scenes/DialogueScene.js';
import { RobotScene } from '../scenes/RobotScene.js';
import { MachineScene } from '../scenes/MachineScene.js';
import { ResearchScene } from '../scenes/ResearchScene.js';
import { GroundStationScene } from '../scenes/GroundStationScene.js';
import { ObservatoryScene } from '../scenes/ObservatoryScene.js';
import { CookingScene } from '../scenes/CookingScene.js';
import { SHOPS } from '../data/shops.js';
import { ITEMS } from '../data/items.js';
import { giftable } from '../systems/Relationships.js';
import { applyChoice } from '../systems/Talk.js'; // P2
import { INDUSTRY, recipeFor } from '../data/industry.js';
import { QUESTS } from '../data/quests.js';
import { RestorationScene } from '../scenes/RestorationScene.js'; // M6
import { ContestScene } from '../scenes/ContestScene.js';
import { MinigameScene } from '../scenes/MinigameScene.js';
import { ResultsScene } from '../scenes/ResultsScene.js';
import { CharacterScene } from '../scenes/CharacterScene.js'; // M7
import { PlacementScene } from '../scenes/PlacementScene.js';
import { MuseumScene } from '../scenes/MuseumScene.js';
import { FURNITURE } from '../data/furniture.js';

const DEFAULT_LABELS = { text: 'Look', mail: 'Check', enter: 'Enter', bed: 'Sleep', shipping: 'Ship', shop: 'Shop', chest: 'Open', noticeboard: 'Read', energy: 'Check', hub: 'Open', dock: 'Robots' };

export const INTERACTIONS = {
  text(scene, obj, it) {
    scene.showDialogue(it.lines, it.speaker);
  },
  mail(scene, obj, it) {
    const flags = scene.world.flags;
    if (it.flag && flags[it.flag]) {
      scene.showDialogue([it.empty || 'Nothing new.']);
      return;
    }
    if (it.flag) flags[it.flag] = true;
    scene.showDialogue(it.lines, it.speaker);
    scene.game.bus.emit('mail:read', { flag: it.flag });
  },
  enter(scene, obj, it) {
    scene.warpTo(it.to, it.spawn || 'entrance');
  },
  bed(scene) {
    const c = scene.world.clock;
    const early = c.minutes < 18 * 60;
    scene.game.push(new ConfirmScene(scene.game, {
      title: early ? "It's still early. Go to bed anyway?" : 'Go to bed for the night?',
      options: [{ label: 'Sleep', value: true }, { label: 'Not yet', value: false }],
      onChoose: (v) => v && scene.sleep(),
    }));
  },
  shipping(scene) {
    scene.game.push(new ShippingBinScene(scene.game, scene.world));
  },
  shop(scene, obj, it) {
    const w = scene.world;
    if (w.npcs.list.some((v) => v.data.keeper === it.shop) && !w.npcs.keeperOnDuty(it.shop)) {
      scene.showDialogue([SHOP_HOURS[it.shop] || 'Nobody is at the counter right now.']);
      return;
    }
    if (it.shop === 'general_store') {
      scene.game.push(new ConfirmScene(scene.game, {
        title: 'Fernsby General Store',
        options: [{ label: 'Seeds & goods', value: 'general_store' }, { label: 'Energy catalogue (Valley Co-op)', value: 'energy_catalogue' }, { label: 'Smart farm catalogue (Hearthline)', value: 'smart_catalogue' }, { label: 'Robotics catalogue (Tinkerfield)', value: 'tinkerfield_catalogue' }, { label: 'Industry catalogue (Ironwheel)', value: 'ironwheel_catalogue' }, { label: 'Livestock (Hollowbrook)', value: 'livestock_catalogue' }, { label: 'Space catalogue (Skyward)', value: 'skyward_catalogue' }, { label: 'Clothing (Fernsby Threads)', value: 'clothing_catalogue' }, { label: 'Brightline counter (phone, snacks, modern home)', value: 'modern_goods' }, { label: 'Leave', value: null }],
        onChoose: (v) => v && scene.game.push(new ShopScene(scene.game, scene.world, v)),
      }));
      return;
    }
    if (it.shop === 'carpenter') { // M7: furniture, papers and floors, farmhouse upgrades
      scene.game.push(new ConfirmScene(scene.game, {
        title: 'Birchwhistle Carpentry',
        options: [{ label: 'Timber & builds', value: 'carpenter' }, { label: 'Furniture catalogue', value: 'furniture_catalogue' }, { label: 'Wallpaper & floors', value: 'decor_catalogue' }, { label: 'Upgrade the farmhouse', value: 'house' }, { label: 'Leave', value: null }],
        onChoose: (v) => (v === 'house' ? houseUpgradeMenu(scene) : v && scene.game.push(new ShopScene(scene.game, scene.world, v))),
      }));
      return;
    }
    scene.game.push(new ShopScene(scene.game, scene.world, it.shop));
  },
  dock(scene, obj) {
    scene.game.push(new RobotScene(scene.game, scene.world, { dockKey: `${obj.tx},${obj.ty}` }));
  },
  // M4
  animal_building(scene, obj) {
    const w = scene.world;
    if (!w.isBuilt(obj.type)) {
      const p = (w.mapState.placed.farm || []).find((q) => q.type === obj.type);
      scene.showDialogue([`Hazel's crew is still building. It will be ready on ${w.dayLabel(p?.data?.builtDay ?? w.dayIndex())}.`]);
      return;
    }
    w.decorateMap(w.getMap('farm'));
    scene.warpTo(obj.type, 'entrance');
  },
  trough(scene) {
    scene.game.toast(scene.world.troughCommand(scene.world.map.id).msg, 2.6);
  },
  nest(scene) {
    scene.game.toast(scene.world.collectEggs().msg, 2.6);
  },
  forage(scene, obj) {
    const r = scene.world.pickForage(obj);
    if (r.msg) scene.game.toast(r.msg, 2);
  },
  cook(scene) {
    scene.game.push(new CookingScene(scene.game, scene.world));
  },
  station(scene) {
    scene.game.push(new GroundStationScene(scene.game, scene.world));
  },
  telescope(scene, obj) {
    scene.game.push(new ObservatoryScene(scene.game, scene.world, obj));
  },
  // M5 mines
  mine(scene) {
    const w = scene.world;
    if (w.liftFloors().length > 1) return scene.openLift();
    w.prepareMine(1);
    scene.warpTo('mine', 'top');
  },
  ladder_down(scene) {
    const r = scene.world.descend();
    if (r) scene.warpTo(r.mapId, r.spawn);
  },
  ladder_up(scene) {
    scene.warpTo('ridge', 'mine_mouth');
  },
  lift(scene) {
    scene.openLift();
  },
  mine_chest(scene, obj) {
    scene.game.toast(scene.world.openMineChest(obj).msg, 3);
  },
  kiln(scene, obj) {
    scene.game.toast(scene.world.kilnCommand(obj).msg, 2.6);
  },
  research(scene) {
    scene.game.push(new ResearchScene(scene.game, scene.world));
  },
  // T5: belts and arms turn a quarter clockwise each time
  rotate(scene, obj) {
    const dir = scene.world.rotateIndustry(obj);
    if (dir) scene.game.toast(`${INDUSTRY[obj.type].short}: now facing ${dir}.`);
  },
  sorter(scene, obj) {
    const w = scene.world;
    const held = w.inventory.slots[w.hotbar];
    const it = held && ITEMS[held.id];
    const current = obj.data?.filter;
    const options = [];
    if (it && it.category !== 'tool') options.push({ label: `Sort out ${it.name}`, value: 'set' });
    if (current) options.push({ label: `Clear filter (${ITEMS[current]?.name || current})`, value: 'clear' });
    options.push({ label: 'Turn it', value: 'turn' }, { label: 'Leave', value: null });
    scene.game.push(new ConfirmScene(scene.game, {
      title: current ? `Sorter: ${ITEMS[current]?.name || current} turns left` : 'Sorter: no filter (hold an item to set one)',
      options,
      onChoose: (v) => {
        if (v === 'set') w.setSorterFilter(obj, held.id) && scene.game.toast(`${it.name} will turn left here.`);
        if (v === 'clear') w.setSorterFilter(obj, null) && scene.game.toast('Filter cleared.');
        if (v === 'turn') INTERACTIONS.rotate(scene, obj);
      },
    }));
  },
  machine(scene, obj) {
    const w = scene.world;
    const k = `${obj.tx},${obj.ty}`;
    w.machineAt(obj.tx, obj.ty);
    const held = w.inventory.slots[w.hotbar];
    if (held && recipeFor(obj.type, held.id)) {
      scene.game.toast(w.machineCommand(k, 'insert', w.hotbar).msg);
      return;
    }
    scene.game.push(new MachineScene(scene.game, w, k));
  },
  energy(scene) {
    scene.game.push(new EnergyDashboardScene(scene.game, scene.world));
  },
  hub(scene, obj) {
    const w = scene.world;
    if (!w.powerSetup().hub) {
      scene.showDialogue([`A ${obj.type.replace(/_/g, ' ')}. It needs a Smart Hub on the farm to be configured.`]);
      return;
    }
    scene.game.push(new SmartHubScene(scene.game, w));
  },
  chest(scene, obj) {
    const w = scene.world;
    const inv = w.chests[obj.data.chestId] || (w.chests[obj.data.chestId] = w.newChestInventory());
    scene.game.push(new ChestScene(scene.game, w, inv));
  },
  noticeboard(scene, obj, it) {
    scene.game.push(new ConfirmScene(scene.game, {
      title: 'Notice Board',
      options: [{ label: 'Read the notices', value: 'read' }, { label: 'Requests', value: 'req' }, { label: 'Check the calendar', value: 'cal' }, { label: 'Leave', value: null }],
      onChoose: (v) => {
        if (v === 'read') scene.showDialogue(it.lines, it.speaker);
        if (v === 'req') { // M6: daily, weekly and seasonal requests
          const list = scene.world.boardRequests?.() || [];
          scene.showDialogue(list.length ? ['Pinned requests:', ...list, '(Track them in the Quests tab. Daily requests are handed in by talking to whoever posted them.)'] : ['No requests today. Check back tomorrow morning.']);
        }
        if (v === 'cal') scene.game.push(new CalendarScene(scene.game, scene.world));
      },
    }));
  },
  // ---- M6: story, restoration and festivals ---------------------------------------------------
  ledger(scene) {
    const w = scene.world;
    const first = !w.flags['ledger.read'];
    const open = () => scene.game.push(new RestorationScene(scene.game, w));
    if (first) scene.game.push(new DialogueScene(scene.game, { lines: w.ledgerIntro(), onClose: open }));
    else open();
  },
  lantern(scene, obj) {
    scene.showDialogue(scene.world.lanternLook(obj).lines);
  },
  journal_page(scene, obj) {
    scene.showDialogue(scene.world.pickPage(obj).lines);
  },
  story(scene, obj, it) {
    scene.showDialogue(scene.world.storyObject(it.id).lines);
  },
  keepers_gate(scene) {
    scene.showDialogue(scene.world.keepersGate().lines);
  },
  festival(scene, obj, it) {
    festivalMenu(scene, it.station, null);
  },
};

/** M6: a festival station's menu (from a station object, or from the villager running it). */
export function festivalMenu(scene, station, villager) {
  const w = scene.world;
  const game = scene.game;
  const f = w.festivalHere?.();
  const opts = (w.festivalOptions?.(station) || []).slice();
  if (!f || !opts.length) {
    scene.showDialogue(['Nothing going on here right now.']);
    return;
  }
  if (villager) opts.unshift({ label: 'Chat', value: 'chat' });
  opts.push({ label: 'Leave', value: null });
  game.push(new ConfirmScene(game, {
    title: f.name,
    options: opts,
    onChoose: (c) => runFestival(scene, f, c, villager),
  }));
}

function runFestival(scene, f, c, villager) {
  const w = scene.world;
  const game = scene.game;
  const say = (lines, speaker) => game.push(new DialogueScene(game, { lines, speaker }));
  if (c === 'chat' && villager) {
    const r = w.talkTo(villager.id);
    game.push(new DialogueScene(game, { lines: r.lines, speaker: r.speaker, portrait: r.portrait }));
  } else if (c === 'about') say([f.desc], w.npcData[f.host]?.short);
  else if (c === 'contest' || c === 'cooking') {
    w.contestKind = c;
    const filter = w.contestFilter(c);
    game.push(new ContestScene(game, w, {
      title: c === 'cooking' ? f.cooking.title : f.contest.title,
      slots: c === 'cooking' ? 1 : f.contest.slots,
      filter: (id) => filter(id),
      hint: c === 'cooking' ? 'Pick one dish for June to taste. She keeps it.' : 'Pick your best things. You keep them; the judges only look.',
      onSubmit: (ids, picks) => game.toast(w.enterContest(c, ids, picks).msg, 3.2),
    }));
  } else if (c === 'show') game.toast(w.enterShow().msg, 3.2);
  else if (c === 'game') {
    const r = w.minigameStart();
    if (!r.ok) return game.toast(r.msg, 2.6);
    game.push(new MinigameScene(game, {
      kind: r.kind, rng: w.rng(), opts: r.opts, // Phase 4: opts = your kite
      onDone: (score) => {
        const res = w.minigameEnd(r.kind, score);
        if (res.msg) game.toast(res.msg, 3.2);
      },
    }));
  } else if (c === 'shop') {
    const id = w.festivalShopId();
    if (id) game.push(new ShopScene(game, w, id));
  } else if (c === 'derby') {
    const rows = w.derbyBoard();
    game.push(new ResultsScene(game, { title: `${f.contest.title} - so far`, rows, prize: null }));
  } else if (c === 'results') {
    const boards = w.festState().results;
    const show = (i) => i < boards.length && game.push(new ResultsScene(game, { ...boards[i], onClose: () => show(i + 1) }));
    show(0);
  } else if (c === 'partner') {
    const list = w.partnerChoices();
    if (!list.length) return say([`Nobody here knows you well enough yet. (${f.partner.minHearts}+ hearts)`]);
    game.push(new ConfirmScene(game, {
      title: f.partner.label,
      options: [...list.map((p) => ({ label: p.name, value: p.id })), { label: 'Not now', value: null }],
      onChoose: (id) => {
        if (!id) return;
        const r = w.choosePartner(id);
        if (r.ok) say(r.lines);
        else game.toast(r.msg, 2.6);
      },
    }));
  } else festMenu(scene, c); // Phase 4: the kite table and the sewing frame (festMenus.js)
}

/** Shown when a keeper is away from the counter. */
export const SHOP_HOURS = {
  general_store: 'Nobody is at the counter. A card says: "Open 9 am to 5 pm. Closed Wednesdays. - Odile"',
  blacksmith: 'The smithy is open 9 am to 4 pm, closed Fridays.',
  carpenter: 'Birchwhistle Carpentry: 9 am to 5 pm, closed Tuesdays.',
  clinic: 'Clinic hours: 9 am to 3 pm, Monday to Friday.',
  tavern: 'The kitchen opens at noon.',
};

/**
 * Talk to (or give the held item to) a villager. Keepers on duty offer their shop.
 */
export function talkToVillager(scene, v) {
  const w = scene.world;
  const game = scene.game;
  const held = w.heldStack;
  // P2: conversation choices change friendship with this villager and may set a flag (systems/Talk.js applyChoice)
  const onChoice = (line, i) => {
    const r = applyChoice(w, v.id, line, i);
    game.bus?.emit('talk:choice', { id: v.id, ask: line.ask || null, index: i, points: r.points });
    return r.reply;
  };
  const say = (r) => game.push(new DialogueScene(game, { lines: r.lines, speaker: r.speaker, portrait: r.portrait, onChoice }));
  const chat = () => say(w.talkTo(v.id));
  const shopId = v.data.keeper;
  const onDuty = shopId && w.npcs.keeperOnDuty(shopId) === v;
  const station = w.festivalStationOf?.(v.id); // M6: villagers running a festival stall
  if (station) return festivalMenu(scene, station, v);
  const options = [];
  if (onDuty) options.push({ label: shopId === 'general_store' ? 'Shop' : `Buy (${SHOPS[shopId]?.name || 'shop'})`, value: 'shop' });
  if (held && giftable(held.id)) options.push({ label: `Give ${ITEMS[held.id]?.name}`, value: 'gift' });
  // T7: quest hand-ins and Tobin's servicing
  for (const d of w.quests?.deliveryGoals?.(v.id) || []) options.push({ label: `Hand over: ${d.goal.label.replace(/^Bring \S+ /, '')}`, value: `quest:${d.id}#${d.index}` }); // M6: several per quest
  const service = v.id === 'tobin' && w.serviceQuote ? w.serviceQuote() : null;
  if (service?.list.length) options.push({ label: `Service my gear (${service.fee}g)`, value: 'service' });
  if (v.id === 'marta' && w.upgradeOptions?.().length) options.push({ label: 'Upgrade a tool', value: 'upgrade' }); // M5
  if (v.id === 'marta' && w.inventory.has('geode')) options.push({ label: `Crack a geode (${w.inventory.count('geode')})`, value: 'geode' }); // M7
  if (!options.length) return chat();
  options.unshift({ label: 'Chat', value: 'chat' });
  options.push({ label: 'Leave', value: null });
  w.faceVillager(v);
  game.push(new ConfirmScene(game, {
    title: v.data.name,
    options,
    onChoose: (c) => {
      if (c === 'chat') chat();
      else if (c === 'geode') {
        const r = w.crackGeode();
        if (r.ok) say({ lines: [r.msg], speaker: v.data.short || v.data.name, portrait: v.data.look });
        else game.toast(r.msg, 2.6);
      }
      else if (c === 'shop') INTERACTIONS.shop(scene, null, { shop: shopId });
      else if (typeof c === 'string' && c.startsWith('quest:')) {
        const [qid, idx] = c.slice(6).split('#');
        const r = w.deliverQuest(qid, idx == null ? null : +idx);
        if (!r.ok) game.toast(r.msg, 2.6);
        else say(r);
      } else if (c === 'upgrade') {
        const opts = w.upgradeOptions();
        game.push(new ConfirmScene(game, {
          title: 'Upgrade which tool? (2 days)',
          options: [...opts.map((o) => ({ label: o.label, value: o.from })), { label: 'Never mind', value: null }],
          onChoose: (id) => id && game.toast(w.orderUpgrade(id).msg, 3.2),
        }));
      } else if (c === 'service') {
        const r = w.serviceGear();
        game.toast(r.msg, 2.6);
      } else if (c === 'gift') {
        const r = w.giveGift(v.id);
        if (!r.ok) game.toast(r.msg, 2.6);
        else say(r);
      }
    },
  }));
}

export function labelFor(it) {
  return it.label || DEFAULT_LABELS[it.kind] || 'Use';
}

/** Pixel rect an object can be interacted with from (its interact area or footprint, slightly padded). */
function interactRect(obj) {
  const a = obj.interactArea || { x: obj.tx, y: obj.ty, w: obj.fw, h: obj.fh };
  return { x: a.x * TILE - 3, y: a.y * TILE - 3, w: a.w * TILE + 6, h: a.h * TILE + 6 };
}

/** The object the player is facing, or null. */
export function findTarget(map, player) {
  const p = player.probe();
  const box = { x: p.x - 4, y: p.y - 4, w: 8, h: 8 };
  let best = null;
  let bestD = Infinity;
  for (const obj of map.objects) {
    if (!obj.interact) continue;
    const r = interactRect(obj);
    const hit = pointInRect(p.x, p.y, r) ? 0 : rectsOverlap(box, r) ? 1 : -1;
    if (hit < 0) continue;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const d = hit * 1000 + Math.hypot(cx - p.x, cy - p.y);
    if (d < bestD) {
      bestD = d;
      best = obj;
    }
  }
  return best;
}

export function runInteraction(scene, obj) {
  const it = obj.interact;
  const fn = INTERACTIONS[it.kind];
  if (!fn) {
    console.warn(`No interaction handler for kind "${it.kind}"`);
    return false;
  }
  fn(scene, obj, it);
  scene.game.bus.emit('interact', { obj, kind: it.kind });
  return true;
}

/** Where to draw the prompt bubble for an object (top-centre of its interact area). */
export function bubbleAnchor(obj) {
  const a = obj.interactArea || { x: obj.tx, y: obj.ty, w: obj.fw, h: obj.fh };
  return { x: (a.x + a.w / 2) * TILE, y: a.y * TILE - 6 };
}

// ---- M7: home, wardrobe, archive ----------------------------------------------------------------
const FURNITURE_LINES = {
  read: ['Almanacs, a seed catalogue from three years ago, and a novel with a pressed thistle for a bookmark.', 'You read a page of a gardening book. Then another. Then you remember the chores.'],
  music: ['You pick out a little tune. It is not bad at all!', 'Plink. Plonk. Something cheerful comes out, eventually.'],
  tank: ['The fish drift past, not worried about anything at all.'],
  sit: ['You sit for a moment. The house creaks comfortably around you.'],
};

/** Open the creator in edit mode (wardrobe, mirror). */
export function openWardrobe(scene) {
  const w = scene.world;
  scene.game.push(new CharacterScene(scene.game, { mode: 'edit', profile: w.profile(), owned: w.wardrobeOwned(), onDone: (p) => p && w.setProfile(p, { keepNames: true }) }));
}

/** Place (or move) a piece with the placement ghost. */
export function placeFurniture(scene, type, obj = null) {
  const w = scene.world;
  scene.game.push(new PlacementScene(scene.game, w, {
    type,
    variant: obj ? obj.variant : 0,
    from: obj ? { x: obj.tx, y: obj.ty } : null,
    onDone: (res) => {
      if (!res) return;
      const r = obj ? w.moveFurniture(obj, res.x, res.y, res.variant) : w.placeFurnitureFromBag(type, res.x, res.y, res.variant);
      if (!r.ok && r.msg) scene.game.toast(r.msg, 2.6);
    },
  }));
}

export function houseUpgradeMenu(scene) {
  const w = scene.world;
  const q = w.houseQuote();
  if (!q.tier) return scene.showDialogue([q.msg], 'Hazel');
  const mats = q.mats.map(([id, n]) => `${n} ${ITEMS[id].name}`).join(', ');
  scene.game.push(new ConfirmScene(scene.game, {
    title: `${q.name}: ${q.gold}g + ${mats} (${q.days} days)`,
    options: [{ label: q.ok ? 'Order it' : `Can't yet - ${q.msg}`, value: q.ok ? 'go' : null }, { label: 'Not now', value: null }],
    onChoose: (v) => {
      if (v !== 'go') return;
      const r = w.orderHouseUpgrade();
      scene.showDialogue([q.desc, r.msg], 'Hazel');
    },
  }));
}

Object.assign(INTERACTIONS, {
  furniture(scene, obj) {
    const w = scene.world;
    const f = FURNITURE[obj.type];
    if (!f) return;
    const options = [];
    const use = { sit: 'Sit down', lamp: obj.on === false ? 'Turn on' : 'Turn off', wardrobe: 'Change clothes', read: 'Browse the shelves', music: 'Play a tune', clock: 'Check the time', tank: 'Watch the fish' }[f.use];
    if (use) options.push({ label: use, value: 'use' });
    if (obj.placed) {
      options.push({ label: 'Move', value: 'move' });
      if (f.rotates) options.push({ label: 'Turn', value: 'turn' });
      options.push({ label: 'Pick up', value: 'pick' });
    }
    options.push({ label: 'Leave', value: null });
    scene.game.push(new ConfirmScene(scene.game, {
      title: f.name,
      options,
      onChoose: (v) => {
        if (v === 'use') {
          if (f.use === 'lamp') w.toggleLamp(obj);
          else if (f.use === 'wardrobe') openWardrobe(scene);
          else if (f.use === 'clock') scene.showDialogue([`It is ${w.clock.timeLabel()}, ${w.clock.dateLabel()}.`]);
          else {
            const lines = FURNITURE_LINES[f.use] || [''];
            scene.showDialogue([lines[Math.floor(Math.random() * lines.length)]]);
          }
        } else if (v === 'move') placeFurniture(scene, obj.type, obj);
        else if (v === 'turn') {
          const r = w.turnFurniture(obj);
          if (!r.ok && r.msg) scene.game.toast(r.msg, 2.4);
        } else if (v === 'pick') {
          const r = w.pickUpFurniture(obj);
          if (!r.ok && r.msg) scene.game.toast(r.msg, 2.4);
        }
      },
    }));
  },
  fridge(scene) {
    const inv = scene.world.fridgeInventory();
    if (!inv) return scene.showDialogue(['The fridge is cold and humming.']);
    scene.game.push(new ChestScene(scene.game, scene.world, inv));
  },
  museum(scene) {
    scene.game.push(new MuseumScene(scene.game, scene.world));
  },
  museum_case(scene, obj) {
    const id = obj.item;
    scene.showDialogue([id ? `${ITEMS[id].name}. ${ITEMS[id].desc}` : 'An empty case, waiting for something worth keeping.']);
  },
});

// Phase 1: traditional artisan crafts (src/world/artisanWorld.js). Ready -> collect; holding something it takes
// -> load it; otherwise a small menu: load from the bag, pick it up (contents come back too), leave.
Object.assign(INTERACTIONS, {
  artisan(scene, obj) {
    const w = scene.world;
    const st = w.artisanState(obj);
    const held = w.heldStack;
    if (st === 'ready' || (st === 'empty' && held && w.artisanTakes(obj, held.id))) {
      const r = w.artisanCommand(obj, 'use'); // collect (the bag hears it: pickup sound + item toast) or load the held item
      scene.game.toast(r.msg, 2.4);
      if (!r.ok) scene.game.sfx?.('ui_error');
      else if (r.loaded) scene.game.sfx?.('place');
      return;
    }
    const options = [];
    if (st === 'empty') for (const it of w.artisanInputs(obj).slice(0, 6)) options.push({ label: `Put in ${it.label}`, value: { load: it.slot } });
    options.push({ label: st === 'working' ? 'Pick it up (takes the batch out)' : 'Pick it up', value: 'pickup' }, { label: 'Leave', value: null });
    scene.game.push(new ConfirmScene(scene.game, {
      title: w.artisanStatus(obj),
      options,
      onChoose: (v) => {
        if (!v) return;
        const r = v === 'pickup' ? w.artisanCommand(obj, 'pickup') : w.artisanCommand(obj, 'load', v.load);
        if (r.msg) scene.game.toast(r.msg, 2.4);
        scene.game.sfx?.(r.ok ? 'place' : 'ui_error');
      },
    }));
  },
});

// ---- Wendmouth Strand and the Glimmer Dell (World methods in world/coastWorld.js) -------------------------------
Object.assign(INTERACTIONS, {
  /** The rowboat between the village landing and the strand. */
  ride(scene, obj, it) {
    scene.game.push(new ConfirmScene(scene.game, {
      title: it.prompt || 'Take the boat?',
      options: [{ label: 'Row', value: true }, { label: 'Not now', value: false }],
      onChoose: (v) => {
        if (!v) return;
        scene.game.sfx?.('splash');
        scene.warpTo(it.to, it.spawn);
      },
    }));
  },
  tide_board(scene) {
    scene.showDialogue(scene.world.tideBoard());
  },
  rock_pool(scene, obj) {
    const r = scene.world.searchPool(obj);
    if (r.ok) scene.game.sfx?.('splash');
    if (r.msg) scene.game.toast(r.msg, 2.6);
  },
  sea_chest(scene, obj) {
    scene.showDialogue(scene.world.openSeaChest(obj).lines);
  },
  driftwood(scene, obj) {
    const r = scene.world.gatherDriftwood(obj);
    if (r.msg) scene.game.toast(r.msg, 2.4);
  },
  thorn_tangle(scene) {
    scene.showDialogue(scene.world.tangleLook());
  },
  ancient_stump(scene, obj) {
    scene.showDialogue(scene.world.stumpLook(obj));
  },
  glow_moths(scene, obj) {
    scene.showDialogue(scene.world.visitMoths(obj).lines);
  },
});

// ---- market day: the two stalls by the bridge (src/world/marketWorld.js) ----------------------------
import { MarketScene, RiverCartScene } from '../scenes/MarketScene.js';
import { TRADER_LINES } from '../data/market.js';
INTERACTIONS.market = function market(scene, obj, it) {
  const w = scene.world;
  const game = scene.game;
  const st = w.marketStatus();
  const nextLine = () => (st === 'closed' ? `The market has packed up for today. Next market: ${w.nextMarketLabel()}.` : `Market day is ${w.marketHoursLabel()}. Next market: ${w.nextMarketLabel()}.`);
  if (it.stall === 'trader') {
    if (st !== 'open') return scene.showDialogue([TRADER_LINES.closed, st === 'early' ? 'Bram is still unloading. Buyers from 8 am.' : nextLine()]);
    const recipe = w.marketRecipe();
    const browse = () => game.push(new RiverCartScene(game, w));
    const swap = w.marketBarter(); // Phase 4: one swap a week
    const askSwap = () => {
      const name = (s) => `${s.qty} ${ITEMS[s.item].name}`;
      const have = w.inventory.count(swap.want.item);
      game.push(new ConfirmScene(game, {
        message: `Bram would like ${name(swap.want)}, and offers ${name(swap.offer)}. You have ${have}.`,
        options: [{ label: 'Swap', value: true, enabled: have >= swap.want.qty }, { label: 'Not today', value: false }],
        onChoose: (v) => {
          if (!v) return;
          const r = w.doMarketBarter();
          game.toast(r.msg, 2.6);
          game.sfx?.(r.ok ? 'coin' : 'ui_error');
        },
      }));
    };
    if (!recipe && (!swap || swap.done)) return browse();
    game.push(new ConfirmScene(game, {
      title: "Bram's River Cart",
      options: [
        { label: 'Browse the cart', value: 'shop' },
        ...(swap && !swap.done ? [{ label: 'Swap of the week', value: 'swap' }] : []),
        ...(recipe ? [{ label: `Recipe card: ${recipe.name} (${recipe.price}g)`, value: 'recipe', enabled: w.money >= recipe.price }] : []),
        { label: 'Leave', value: null },
      ],
      onChoose: (v) => {
        if (v === 'shop') browse();
        else if (v === 'swap') askSwap();
        else if (v === 'recipe') {
          const r = w.buyMarketRecipe();
          game.toast(r.msg, 2.6);
          game.sfx?.(r.ok ? 'coin' : 'ui_error');
        }
      },
    }));
    return;
  }
  const open = () => game.push(new MarketScene(game, w));
  if (w.mkt().held.length) {
    const r = w.marketCollectHeld();
    game.toast(r.msg, 2.6);
    if (!r.ok || st === 'off' || st === 'closed') return;
  }
  if (st === 'off' || st === 'closed') return scene.showDialogue([nextLine(), 'Set out up to six kinds of goods on market day and price them as you like. Pip minds the stall.']);
  open();
};

// ---- Phase 2 modern touches (World methods in world/modernWorld.js, data in data/modern.js) ------------------------
import { MODERN_USE, MODERN_LINES } from '../data/modern.js';
/** Marta's counter gains the Sparrowcell cordless tools once you have owned a gold tool. Wrapped, never replaced. */
const stockShop = INTERACTIONS.shop;
INTERACTIONS.shop = function shop(scene, obj, it) {
  const w = scene.world;
  const away = w.npcs.list.some((v) => v.data.keeper === it.shop) && !w.npcs.keeperOnDuty(it.shop);
  if (it.shop !== 'blacksmith' || away || !w.modernToolsUnlocked?.()) return stockShop(scene, obj, it);
  scene.game.push(new ConfirmScene(scene.game, {
    title: 'Ironroot Smithy',
    options: [{ label: 'Ore, bars & gear', value: 'blacksmith' }, { label: 'Cordless tools (Sparrowcell)', value: 'cordless_tools' }, { label: 'Leave', value: null }],
    onChoose: (v) => v && scene.game.push(new ShopScene(scene.game, w, v)),
  }));
};
Object.assign(INTERACTIONS, {
  /** The Valley Co-op charge & call kiosk on the square: top up cordless tools, or ring a shop. */
  kiosk(scene) {
    const w = scene.world;
    const q = w.kioskQuote();
    const options = [];
    if (q.tools.length) options.push({ label: `Charge my tools (${q.fee}g)`, value: 'charge', enabled: w.money >= q.fee });
    options.push({ label: 'Use the payphone', value: 'phone' }, { label: 'Leave', value: null });
    scene.game.push(new ConfirmScene(scene.game, {
      title: 'Valley Co-op Charge & Call',
      options,
      onChoose: (v) => {
        if (v === 'charge') {
          const r = w.kioskCharge();
          scene.game.toast(r.msg, 2.6);
          scene.game.sfx?.(r.ok ? 'coin' : 'ui_error');
        } else if (v === 'phone') scene.openPhone?.({ mode: 'payphone' });
      },
    }));
  },
  /** The vending machine by the Copper Kettle. */
  vending(scene) {
    scene.game.push(new ShopScene(scene.game, scene.world, 'vending'));
  },
});
/** Modern furniture with its own use (TV, laptop, espresso, mini fridge, records, speaker); the rest is stock. */
const stockFurniture = INTERACTIONS.furniture;
INTERACTIONS.furniture = function furniture(scene, obj, it) {
  const f = FURNITURE[obj.type];
  const use = MODERN_USE[f?.mod];
  if (!use) return stockFurniture(scene, obj, it);
  const w = scene.world;
  const game = scene.game;
  const options = [{ label: use.option, value: 'use' }];
  if (obj.placed) options.push({ label: 'Move', value: 'move' }, { label: 'Pick up', value: 'pick' });
  options.push({ label: 'Leave', value: null });
  const say = (lines, onClose) => game.push(new DialogueScene(game, { lines, onClose }));
  game.push(new ConfirmScene(game, {
    title: f.name,
    options,
    onChoose: (v) => {
      if (v === 'move') return placeFurniture(scene, obj.type, obj);
      if (v === 'pick') {
        const r = w.pickUpFurniture(obj);
        if (!r.ok && r.msg) game.toast(r.msg, 2.4);
        return;
      }
      if (v !== 'use') return;
      const pick = (k) => MODERN_LINES[k][Math.floor(Math.random() * MODERN_LINES[k].length)];
      if (f.mod === 'tv') {
        obj.watching = true;
        say([pick('tv')], () => { obj.watching = false; });
      } else if (f.mod === 'laptop') scene.openPhone?.({ mode: 'laptop' });
      else if (f.mod === 'coffee') {
        const r = w.espresso();
        game.toast(r.msg, 2.6);
        if (r.ok) game.sfx?.('eat');
      } else if (f.mod === 'fridge') game.push(new ChestScene(game, w, w.miniFridgeInventory()));
      else if (MODERN_LINES[f.mod]) say([pick(f.mod)]);
    },
  }));
};

// ---- Phase 3 animals: the trough menu (hay + let them out) and the incubator (src/world/pastureMenus.js)
import { PASTURE_INTERACTIONS } from './pastureMenus.js';
import { festMenu } from './festMenus.js'; // Phase 4 festivals
Object.assign(INTERACTIONS, PASTURE_INTERACTIONS);

// ---- Phase 3 crops: fruit trees (World methods in world/orchardWorld.js) ------------------------------------------
INTERACTIONS.fruit_tree = function fruitTree(scene, obj) {
  const r = scene.world.pickFruit(obj);
  if (r.picked) scene.harvestFx?.({ item: r.item, qty: r.picked, quality: 0 }, { x: obj.tx, y: obj.ty });
  if (r.msg) scene.game.toast(r.msg, 2.4);
};

// ---- Phase 4 night events (World methods in world/nightWorld.js) ----------------------------------------------------
INTERACTIONS.night_find = function nightFind(scene, obj) {
  const r = scene.world.nightTouch(obj);
  if (r.lines) scene.showDialogue(r.lines);
  else if (r.msg) scene.game.toast(r.msg, 2.6);
};
