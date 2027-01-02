// One palette for the whole game: every sprite, tile and panel pulls from here.
export const P = {
  ink: '#2a1f33',
  inkSoft: '#4a3b55',
  outline: '#2a1f33',

  grass: '#68b452',
  grassDark: '#4e9a45',
  grassDeep: '#3b7d3c',
  grassLight: '#8ccb63',

  dirt: '#c99c63',
  dirtDark: '#a87a4b',
  dirtLight: '#dcb67e',

  sand: '#ead69c',
  sandDark: '#d3ba7e',
  sandLight: '#f6e8bd',

  water: '#4a8fd0',
  waterDark: '#3a73b6',
  waterDeep: '#2f5f9c',
  waterLight: '#79b8e8',
  foam: '#e0f3ff',

  stone: '#aaa39e',
  stoneDark: '#857e7c',
  stoneLight: '#c9c3bc',
  stoneDeep: '#66605f',

  wood: '#9c6b43',
  woodDark: '#764d2e',
  woodDeep: '#553420',
  woodLight: '#bd8858',

  leaf: '#3f9049',
  leafDark: '#2d703d',
  leafDeep: '#215638',
  leafLight: '#62b257',
  pine: '#2f7a52',
  pineDark: '#235f43',
  pineLight: '#46976a',

  trunk: '#7d5537',
  trunkDark: '#5b3b26',

  plaster: '#efe1c3',
  plasterDark: '#d6c19d',
  glass: '#a6daee',
  glassDark: '#6eaed3',
  glassLight: '#e4f6ff',

  roofRed: '#bb5440',
  roofGreen: '#4f8c59',
  roofBlue: '#4f6fab',
  roofSlate: '#5d6274',
  roofBrown: '#8d5c3d',
  roofPlum: '#7b4258',
  roofTeal: '#3f8a8a',
  roofOchre: '#c08a3a',

  metal: '#9aa3ad',
  metalDark: '#6c7480',
  gold: '#e8c050',
  goldDark: '#b88d2c',
  fire: '#f08a3c',
  fireLight: '#ffd36b',

  red: '#d6534a',
  pink: '#ee8fa8',
  yellow: '#f3d35b',
  white: '#fbf6ea',
  purple: '#9a72c8',
  blue: '#6a9ae0',
  cloth: '#c9534f',

  // UI
  parchment: '#f4e6c6',
  parchmentDark: '#e3cc9e',
  frame: '#6d4529',
  frameLight: '#a06c3f',
  frameDark: '#3e2717',
  text: '#3b2719',
  textSoft: '#7a5a40',
  highlight: '#f7d774',
  uiDark: '#241a2c',
  uiDarkEdge: '#4b3a5a',
  void: '#120d18',

  // Phase 2 UI polish (P2-E): readable variants on parchment
  parchmentLight: '#fbf1d8',
  frameShade: '#563620',
  hover: '#f9edc6',
  uiDarkLight: '#5d4a6e',
  textDisabled: '#9a8262',
  goldText: '#94680f', // money and prices on parchment (goldDark is too faint on it)
  good: '#3d7a32',
  bad: '#b23a2e',
  qualityText: ['#3b2719', '#5f6b78', '#a77a10', '#7a4fb0'], // Normal, Fine, Prime, Heirloom as text on parchment
};

/** Lighten (amt>0) or darken (amt<0) a hex colour. amt in [-1,1]. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

// Appearance presets used by the character renderer (expanded in M7 character creation).
export const SKIN_TONES = ['#f6d5b8', '#eab894', '#d39a6e', '#b07a4f', '#8a5a39', '#5f3c27'];
export const HAIR_COLORS = ['#2b2230', '#5a3a26', '#8b5a2b', '#c98b3c', '#e8c870', '#b5433a', '#e8e2d6', '#6a8fd0', '#7a4f9a'];
