// Phase 3 menus for the animals: the trough (hay + the "let them out" switch), the incubator, and the extra choices in
// an animal's own menu (start a family, find a new home). Everything acts through World methods in pastureWorld.js.
import { ConfirmScene } from '../scenes/ConfirmScene.js';
import { BUILDINGS } from '../data/animals.js';

const say = (game, r, good = 'place') => {
  if (r.msg) game.toast?.(r.msg, 2.8);
  game.sfx?.(r.ok ? good : 'ui_error');
};

export const PASTURE_INTERACTIONS = {
  trough(scene) {
    const w = scene.world;
    const b = w.map.id;
    const out = w.letsOut(b);
    const max = BUILDINGS[b].capacity * 4;
    scene.game.push(new ConfirmScene(scene.game, {
      title: `Trough: ${w.herd.hay[b]}/${max} hay`,
      options: [{ label: 'Fill with hay', value: 'hay' }, { label: `Let them out: ${out ? 'yes' : 'no'}`, value: 'out' }, { label: 'Leave', value: null }],
      onChoose: (v) => {
        if (v === 'hay') say(scene.game, w.troughCommand(b));
        else if (v === 'out') say(scene.game, w.setLetOut(b, !out), 'ui_select');
      },
    }));
  },
  incubator(scene, obj) {
    const w = scene.world;
    const title = w.incubatorStatus(obj);
    const options = obj.data.egg ? [{ label: 'Take the egg out', value: 'empty' }] : w.incubatorInputs().slice(0, 6).map((it) => ({ label: `Put in ${it.label}`, value: { load: it.slot } }));
    options.push({ label: obj.data.egg ? 'Pick it up (egg too)' : 'Pick it up', value: 'pickup' }, { label: 'Leave', value: null });
    scene.game.push(new ConfirmScene(scene.game, {
      title,
      options,
      onChoose: (v) => v && say(scene.game, typeof v === 'object' ? w.incubatorCommand(obj, 'load', v.load) : w.incubatorCommand(obj, v)),
    }));
  },
};

/** "More" in the animal menu. `onGone` runs when the animal has left for its new home. */
export function openAnimalMore(game, world, id, onGone) {
  const fam = world.familyInfo(id);
  const options = [];
  if (fam.barn) options.push({ label: 'Start a family', value: 'family' });
  options.push({ label: 'Find a new home', value: 'rehome' }, { label: 'Back', value: null });
  game.push(new ConfirmScene(game, {
    title: world.herd.get(id)?.name || 'Animal',
    options,
    onChoose: (v) => {
      if (v === 'family') chooseMate(game, world, id, fam);
      else if (v === 'rehome') confirmRehome(game, world, id, onGone);
    },
  }));
}

function chooseMate(game, world, id, fam) {
  if (!fam.ok) return say(game, fam);
  game.push(new ConfirmScene(game, {
    title: 'Start a family with',
    options: [...fam.mates.map((m) => ({ label: m.name, value: m.id })), { label: 'Not now', value: null }],
    onChoose: (mate) => mate && say(game, world.startFamily(id, mate), 'heart'),
  }));
}

function confirmRehome(game, world, id, onGone) {
  const q = world.rehomeQuote(id);
  if (!q.ok) return say(game, q);
  game.push(new ConfirmScene(game, {
    title: 'Say goodbye?',
    message: q.msg,
    options: [{ label: 'Keep them', value: false }, { label: `Send to Theo (${q.pay}g)`, value: true }],
    cancelValue: false,
    onChoose: (v) => {
      if (v !== true) return;
      const r = world.rehomeAnimal(id, true);
      say(game, r, 'coin');
      if (r.ok) onGone?.();
    },
  }));
}
