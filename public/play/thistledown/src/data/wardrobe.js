// M7 character creation and wardrobe: every choosable part, colour palettes, presets. Pure data.
// Presentation is free: any hair, outfit, hat or accessory goes with any other; nothing is tied to a body type.
// To add an asset: draw it in gfx/characters.js (+ portraits.js), then add its id to the part below.
import { HAIR_STYLES, OUTFITS, HATS, BEARDS, DEFAULT_LOOK } from '../gfx/characters.js';

export const SKIN_TONES = ['#f6d7bd', '#eab894', '#d9a27a', '#c68b62', '#a8704a', '#8a5638', '#6e4128', '#55301c', '#f0c8a8', '#b97f58'];
export const HAIR_COLORS = ['#1f1712', '#3a2a1e', '#6b4228', '#8a5a32', '#b07a45', '#d9a95c', '#ecd59a', '#c45a2e', '#8f2f22', '#e8e4dc', '#9aa0a8', '#5a6fb0', '#4f8a5c', '#c76aa8'];
export const EYE_COLORS = ['#5a4632', '#3a2a1e', '#3f6fa0', '#4f8a5c', '#8a6a3a', '#6b6f78', '#7a4fa0', '#2e3a4a'];
export const CLOTH_COLORS = [
  '#e9e1cf', '#f4f0e6', '#c9b8a0', '#465a8c', '#4f74b0', '#7fa8d8', '#3f7a5a', '#6aa86a', '#a8c46a', '#d9b84a',
  '#e08a3a', '#c9534f', '#a8423a', '#8f4a7a', '#c78ab8', '#6a4f8f', '#5a4a3c', '#6a4430', '#3a3a44', '#2b2b30',
];
export const PRONOUNS = ['they', 'she', 'he'];
export const PRONOUN_LABELS = { they: 'they/them', she: 'she/her', he: 'he/him' };

// Base sets come from the character renderer; M7 adds new pieces (drawn by the art pass).
export const M7_HAIR = ['twinbuns', 'waves', 'topknot', 'pixie'];
export const M7_OUTFITS = ['jumper', 'tunic', 'jacket', 'smock'];
export const M7_HATS = ['sunhat', 'beret', 'woolcap', 'flowercrown', 'bandana'];
export const ACCESSORIES = [null, 'scarf', 'earrings', 'flowerpin', 'satchelstrap'];

const uniq = (a) => [...new Set(a)];
export const STYLE_OPTIONS = {
  hairStyle: uniq([...HAIR_STYLES, ...M7_HAIR]),
  outfit: uniq([...OUTFITS, ...M7_OUTFITS]),
  hat: uniq([...HATS, ...M7_HATS]),
  accessory: ACCESSORIES,
  beard: BEARDS,
};

export const LABELS = {
  short: 'Short', long: 'Long', bob: 'Bob', bun: 'Bun', spiky: 'Spiky', ponytail: 'Ponytail', bald: 'Shaved', curly: 'Curly', braid: 'Braid',
  twinbuns: 'Twin buns', waves: 'Waves', topknot: 'Top knot', pixie: 'Pixie',
  tee: 'Tee', overalls: 'Overalls', vest: 'Vest', dress: 'Dress', apron: 'Apron', coat: 'Coat', jumper: 'Jumper', tunic: 'Tunic', jacket: 'Jacket', smock: 'Smock',
  straw: 'Straw hat', cap: 'Cap', kerchief: 'Kerchief', beanie: 'Beanie', sunhat: 'Sun hat', beret: 'Beret', woolcap: 'Wool cap', flowercrown: 'Flower crown', bandana: 'Bandana',
  scarf: 'Scarf', earrings: 'Earrings', flowerpin: 'Flower pin', satchelstrap: 'Satchel strap',
  full: 'Full beard', mustache: 'Moustache', stubble: 'Stubble',
};
export const labelOf = (id) => (id == null ? 'None' : LABELS[id] || id);

/** Ordered creator rows. kind 'style' cycles ids; kind 'color' cycles a palette. */
export const PARTS = [
  { key: 'skin', label: 'Skin', kind: 'color', options: SKIN_TONES },
  { key: 'hairStyle', label: 'Hair', kind: 'style', options: STYLE_OPTIONS.hairStyle },
  { key: 'hair', label: 'Hair colour', kind: 'color', options: HAIR_COLORS },
  { key: 'eyes', label: 'Eyes', kind: 'color', options: EYE_COLORS },
  { key: 'beard', label: 'Facial hair', kind: 'style', options: STYLE_OPTIONS.beard },
  { key: 'outfit', label: 'Outfit', kind: 'style', options: STYLE_OPTIONS.outfit },
  { key: 'shirt', label: 'Shirt', kind: 'color', options: CLOTH_COLORS },
  { key: 'accent', label: 'Outfit tint', kind: 'color', options: CLOTH_COLORS },
  { key: 'pants', label: 'Trousers', kind: 'color', options: CLOTH_COLORS },
  { key: 'shoes', label: 'Shoes', kind: 'color', options: CLOTH_COLORS },
  { key: 'hat', label: 'Hat', kind: 'style', options: STYLE_OPTIONS.hat },
  { key: 'accessory', label: 'Accessory', kind: 'style', options: STYLE_OPTIONS.accessory },
  { key: 'glasses', label: 'Glasses', kind: 'style', options: [false, true] },
];

/** Pieces every new farmer owns; the rest come as clothing items (wardrobe unlocks). */
export const STARTER_OWNED = {
  hairStyle: STYLE_OPTIONS.hairStyle, // hair is always free
  beard: STYLE_OPTIONS.beard,
  outfit: ['tee', 'overalls', 'vest', 'dress', 'apron', 'coat'],
  hat: [null, 'straw', 'cap', 'kerchief', 'beanie'],
  accessory: [null, 'scarf'],
  glasses: [false, true],
};
/** Clothing items that unlock a piece: id `cloth_<part>_<piece>`. Price in gold (catalogue). */
export const CLOTHING = [
  ['outfit', 'jumper', 900], ['outfit', 'tunic', 900], ['outfit', 'jacket', 1400], ['outfit', 'smock', 800],
  ['hat', 'sunhat', 700], ['hat', 'beret', 700], ['hat', 'woolcap', 600], ['hat', 'flowercrown', 0], ['hat', 'bandana', 500],
  ['accessory', 'earrings', 600], ['accessory', 'flowerpin', 400], ['accessory', 'satchelstrap', 500],
];
export const clothingId = (part, piece) => `cloth_${part}_${piece}`;

/** Quick-start looks (any of them can be changed afterwards). */
export const PRESETS = [
  { name: 'Meadow', look: { ...DEFAULT_LOOK, skin: '#eab894', hair: '#6b4228', hairStyle: 'ponytail', outfit: 'overalls', accent: '#4f74b0', shirt: '#e9e1cf', hat: 'straw', accessory: null, beard: null } },
  { name: 'Hearth', look: { ...DEFAULT_LOOK, skin: '#a8704a', hair: '#1f1712', hairStyle: 'curly', outfit: 'vest', accent: '#a8423a', shirt: '#f4f0e6', pants: '#3a3a44', hat: null, accessory: 'scarf', beard: 'stubble' } },
  { name: 'Ridge', look: { ...DEFAULT_LOOK, skin: '#d9a27a', hair: '#ecd59a', hairStyle: 'bob', outfit: 'coat', accent: '#3f7a5a', shirt: '#c9b8a0', pants: '#5a4a3c', hat: 'beanie', accessory: null, beard: null, glasses: true } },
];

export const DEFAULT_PROFILE = { name: 'Farmer', farmName: 'Thistledown', pronouns: 'they', look: { ...DEFAULT_LOOK, accessory: null, beard: null, glasses: false } };

/** A random look from the starter pieces (seeded rng: () => 0..1). */
export function randomLook(rng = Math.random, owned = STARTER_OWNED) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const look = { ...DEFAULT_LOOK };
  for (const p of PARTS) {
    const opts = p.kind === 'style' && owned[p.key] ? owned[p.key] : p.options;
    look[p.key] = pick(opts);
  }
  if (rng() < 0.6) look.beard = null;
  if (rng() < 0.7) look.glasses = false;
  return look;
}

/** Clamp a saved/typed profile to known values. */
export function cleanProfile(p = {}) {
  const look = { ...DEFAULT_PROFILE.look, ...(p.look || {}) };
  const name = String(p.name || '').replace(/[^\p{L}\p{N} '\-.]/gu, '').trim().slice(0, 12) || DEFAULT_PROFILE.name;
  const farmName = String(p.farmName || '').replace(/[^\p{L}\p{N} '\-.]/gu, '').trim().slice(0, 16) || DEFAULT_PROFILE.farmName;
  const pronouns = PRONOUNS.includes(p.pronouns) ? p.pronouns : 'they';
  return { name, farmName, pronouns, look };
}
