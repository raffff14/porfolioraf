// Hand-pixelled 16x32 character sprites, composed from layered templates and recoloured per look.
// The same renderer serves the player, the M7 character creator and every NPC.
//
// Template letters → colours (see colourFor):
//   S skin  s skin shade  E lash/eye-line  e eye shine  I iris  B blush  M mouth
//   H hair  h hair shade  L hair shine  R hair tie / hat ribbon
//   C shirt c shirt shade K shirt light  A sleeve  a sleeve shade
//   T belt  P legs  p legs shade  F shoe  f shoe shade  G shoe shine
//   O overalls  o overalls shade  W brass button  V vest  v vest shade  D dress  d dress shade
//   Y straw  Z straw shade  Q cap  q cap shade
//   j skin highlight (bald crown)  u stubble  g glasses frame
//   M7: X accessory/knit (outfit colour) x its shade  J strap leather U strap shade  w sunhat straw-cream z its shade
//       r petal pink  y petal yellow  b petal blue  l leaf green
//
// M3 look keys (all optional; defaults render exactly as before):
//   hairStyle + bald | curly | braid   outfit + apron | coat   hat + kerchief | beanie
//   beard: null | full | mustache | stubble (hair colour)   glasses: bool   build: adult | child | elder
// M7 look keys: hairStyle + twinbuns | waves | topknot | pixie   outfit + jumper | tunic | jacket | smock
//   hat + sunhat | beret | woolcap | flowercrown | bandana   accessory: null | scarf | earrings | flowerpin | satchelstrap
import { paint, selOutline, mirror } from './pixel.js';
import { P, shade } from './palette.js';

export const FRAME_W = 16;
export const FRAME_H = 32;
export const DIR_ORDER = ['down', 'left', 'right', 'up'];
export const HAIR_STYLES = ['short', 'long', 'bob', 'bun', 'spiky', 'ponytail', 'bald', 'curly', 'braid', 'twinbuns', 'waves', 'topknot', 'pixie'];
export const OUTFITS = ['tee', 'overalls', 'vest', 'dress', 'apron', 'coat', 'jumper', 'tunic', 'jacket', 'smock'];
export const HATS = [null, 'straw', 'cap', 'kerchief', 'beanie', 'sunhat', 'beret', 'woolcap', 'flowercrown', 'bandana'];
export const ACCESSORY_IDS = [null, 'scarf', 'earrings', 'flowerpin', 'satchelstrap']; // M7
export const BEARDS = [null, 'full', 'mustache', 'stubble'];
export const BUILDS = ['adult', 'child', 'elder'];

export const DEFAULT_LOOK = {
  skin: '#eab894',
  hair: '#6b4228',
  hairStyle: 'short',
  eyes: '#5a4632',
  shirt: '#e9e1cf',
  outfit: 'overalls',
  accent: '#4f74b0', // overalls / vest colour
  pants: '#465a8c',
  shoes: '#6a4430',
  hat: null,
};

const t = (y, rows) => ({ y, rows });

// ---------------------------------------------------------------- faces
// prettier-ignore
const FACE = {
  front: t(5, [
    '.....SSSSSS.....',
    '...SSSSSSSSSS...',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '..ssssssssssss..',
    '..SSEESSSSEESs..',
    '..SSeISSSSeISs..',
    '..SBIISSSSIIBs..',
    '..SSSSSMMSSSSs..',
    '...SSSSSSSSSs...',
    '....sSSSSSSs....',
  ]),
  side: t(5, [
    '....SSSSSSS.....',
    '...SSSSSSSSSs...',
    '..SSSSSSSSSSs...',
    '..SSSSSSSSSSs...',
    '..sssssssSSSs...',
    '..SEESSSSSSSs...',
    '.SSeISSSSSSSs...',
    '..SIIBSSSSSSs...',
    '..SMSSSSSSSs....',
    '...SSSSSSSSs....',
    '....sSSSSSs.....',
  ]),
  back: t(5, [
    '.....SSSSSS.....',
    '...SSSSSSSSSS...',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '..SSSSSSSSSSSs..',
    '...SSSSSSSSSs...',
    '....sSSSSSSs....',
  ]),
};

// ---------------------------------------------------------------- hair
// prettier-ignore
const TOP_FRONT = [
  '.....HHHHHH.....',
  '...HHHLLHHHHH...',
  '..HHHLLLLHHHHh..',
  '.HHHHHHHHHHHHHh.',
  '.HHHHHHHHHHHHHh.',
  '.HHHHHHHHHHHHhh.',
];
// prettier-ignore
const TOP_SIDE = [
  '.....HHHHHH.....',
  '...HHLLHHHHHH...',
  '..HHLLLHHHHHHh..',
  '.HHHHHHHHHHHHHh.',
  '.HHHHHHHHHHHHHh.',
  '.HHHHHHHHHHHHHh.',
];
// prettier-ignore
const SHORT_FRONT_FRINGE = [
  '.HHH.HHH.HH.Hhh.',
  '.Hh..........hh.',
  '.hh..........hh.',
  '..h...........h.',
];
// prettier-ignore
const HAIR = {
  short: {
    front: t(3, [...TOP_FRONT, ...SHORT_FRONT_FRINGE]),
    side: t(3, [...TOP_SIDE,
      '..HH.HHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHhh.',
      '........HHHHhh..',
      '.........hhhh...',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHHHHHHhh..',
      '..HHhHHHHhHHhh..',
      '...hHHHHHHHHh...',
      '....hhhhhhhh....',
    ]),
  },
  long: {
    front: t(3, [...TOP_FRONT,
      '.HHHHHHh.HHHHhh.',
      '.HHh.........hh.',
      '.HHh.........hh.',
      '.HHh.........hh.',
      '.HH..........hh.',
      '.HHH........hhh.',
      '.HHHh......hhhh.',
      '.HHHH......hhhh.',
      '.HHH........hhh.',
      '.HHH........hhh.',
      '.HH..........hh.',
      '..H..........h..',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HH.HHHHHHHHHh.',
      '.......HHHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHhh.',
      '........HHHHHhh.',
      '........HHHHHhh.',
      '........HHHHHhh.',
      '.........HHHHhh.',
      '.........HHHHh..',
      '.........HHHhh..',
      '..........HHh...',
      '..........hh....',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHLHHHHHHhh.',
      '..HHHHHHHHHHHh..',
      '..HHHHHHHHHHHh..',
      '..HHHHHHHHHHHh..',
      '..HHHHHHHHHHhh..',
      '..hHHHHHHHHHhh..',
      '..hHHHHHHHHHhh..',
      '...hHHHHHHHhh...',
      '....hhhhhhhh....',
    ]),
  },
  bob: {
    front: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHhh.',
      '.HHh.........hh.',
      '.HHh.........hh.',
      '.HHh.........hh.',
      '.hhh........hhh.',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HHHHHHHHHHHHh.',
      '.......HHHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHhh.',
      '......hHHHHHHhh.',
      '......hhhhhhhh..',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '.hhhhhhhhhhhhhh.',
    ]),
  },
  bun: {
    extra: t(1, [
      '......HLHh......',
      '.....HHHHHh.....',
    ]),
    front: t(3, [...TOP_FRONT,
      '.HHHHHh...hHHhh.',
      '.HH..........hh.',
      '.Hh...........h.',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HHHhHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHh..',
      '........HHHhh...',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHHHHHHhh..',
      '..HHHHHHHHHHhh..',
      '...hHHHHHHHHh...',
      '....hhhhhhhh....',
    ]),
  },
  spiky: {
    extra: t(1, [
      '...H..HH..H.....',
      '...HH.HHH.HH.H..',
    ]),
    front: t(3, [...TOP_FRONT,
      '.HhHHhHHhHHhHhh.',
      '.H...........hh.',
      '..............h.',
    ]),
    side: t(3, [...TOP_SIDE,
      '.HhHHhHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHh..',
      '........HHHh....',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHhHHHhHHHhHHh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHHHHHHhh..',
      '..HHHHHHHHHHhh..',
      '...hHHHHHHHHh...',
      '....hhhhhhhh....',
    ]),
  },
  ponytail: {
    front: t(3, [...TOP_FRONT,
      '.HHH.HHH.HH.Hhh.',
      '.Hh..........hh.',
      '.hh..........hh.',
      '..h..........hh.',
      '.............hh.',
      '..............h.',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HH.HHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHRHh.',
      '.......ssHHHHHh.',
      '........HHHHHHh.',
      '...........HHh..',
      '...........HHh..',
      '...........Hhh..',
      '............hh..',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHRRHHHhh..',
      '..HHHHHHHHHHhh..',
      '...hHHHHHHHHh...',
      '....hhHHHhhh....',
      '......HHHh......',
      '......HHHh......',
      '.......Hh.......',
    ]),
  },
  bald: {
    front: t(3, [
      '.....SSSSSS.....',
      '...SSSjjSSSSS...',
      '..SSSjjjSSSSSs..',
      '..SSSSjSSSSSSs..',
      '.HSSSSSSSSSSSsh.',
      '.HSSSSSSSSSSSsh.',
      '.hSSSSSSSSSSSsh.',
      '.h............h.',
    ]),
    side: t(3, [
      '.....SSSSSS.....',
      '...SSjjSSSSSS...',
      '..SSjjSSSSSSSs..',
      '..SSSSSSSSSSSs..',
      '..SSSSSSSSSHHh..',
      '..SSSSSSSSSHHh..',
      '..SSSSSSSSSHhh..',
      '..........HHh...',
      '..........Hh....',
    ]),
    back: t(3, [
      '.....SSSSSS.....',
      '...SSSjjSSSSS...',
      '..SSSjjSSSSSSs..',
      '..SSSSSSSSSSSs..',
      '..SSSSSSSSSSSs..',
      '..SSSSSSSSSSSs..',
      '.hHHHHHHHHHHHHh.',
      '.hHHHHHHHHHHHhh.',
      '..hHHHHHHHHHhh..',
      '...hhhhhhhhhh...',
    ]),
  },
  curly: {
    extra: t(2, [
      '....HH.HHH.HH...',
    ]),
    extraSideDx: 0,
    front: t(3, [
      '...HHHHLHHHHHh..',
      '..HHHLLLHHHHHhh.',
      '.HHHLLHHHHHHHHh.',
      '.HHHHHHHHHHHHHhh',
      '.HHhHHhHHhHHhHhh',
      '.HH.h..h..h..hhh',
      'HHh..........hhh',
      '.Hh..........hh.',
      '.hh..........hh.',
      '..h..........h..',
    ]),
    side: t(3, [
      '...HHHHLHHHHH...',
      '..HHHLLLHHHHHh..',
      '.HHHLLHHHHHHHHh.',
      '.HHHHHHHHHHHHHh.',
      '.HhHHhHHHHHHHHhh',
      '..h..h.HHHHHHHhh',
      '.......sSHHHHHhh',
      '.......ssHHHHHhh',
      '........HHHHHhh.',
      '........hHHHhh..',
      '.........hhh....',
    ]),
    back: t(3, [
      '...HHHHLHHHHHh..',
      '..HHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHHhh',
      'HHHHhHHHHhHHHhhh',
      '.HHHHHHHHHHHHHhh',
      '.HHhHHHHHhHHHhh.',
      '..HHHHHHHHHHHhh.',
      '..hHHhHHHhHHhh..',
      '...hhhhhhhhhh...',
    ]),
  },
  braid: {
    front: t(3, [...TOP_FRONT,
      '.HHH.HHH.HH.Hhh.',
      '.Hh..........hh.',
      '.hh..........hh.',
      '..h..........Hh.',
      '.............hH.',
      '............hHh.',
      '............HhH.',
      '............hHh.',
      '............HhH.',
      '............hHh.',
      '.............R..',
      '.............H..',
      '.............h..',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HH.HHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHhh.',
      '........HHHHhh..',
      '..........HhH...',
      '..........hHh...',
      '..........HhH...',
      '..........hHh...',
      '..........HhH...',
      '...........R....',
      '...........H....',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHHHHHHhh..',
      '..HHhHHHHhHHhh..',
      '...hHHHHHHHHh...',
      '....hhHHHhhh....',
      '......HhH.......',
      '......hHh.......',
      '......HhH.......',
      '......hHh.......',
      '.......R........',
      '.......H........',
    ]),
  },
  // ---- M7
  twinbuns: {
    extra: t(1, [
      '..HHh......HHh..',
      '.HLHHh....HLHHh.',
      '.HHHhh....HHHhh.',
      '..RR........RR..',
    ]),
    extraSideDx: 0,
    front: t(3, [...TOP_FRONT,
      '.HHH.HHHH.HHHhh.',
      '.Hh..........hh.',
      '.hh..........hh.',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HH.HHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHh..',
      '........HHHhh...',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHHHHHHhh..',
      '...hHHHHHHHHh...',
      '....hhhhhhhh....',
    ]),
  },
  waves: {
    front: t(3, [...TOP_FRONT,
      '.HHHhHHHHHhHHhh.',
      '.HHh.........hh.',
      '.HhH........Hhh.',
      '.HHh.........hh.',
      '.hHH........hHh.',
      '.HHh........hhh.',
      '..hHh......hHh..',
      '..h..........h..',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HHhHHHHHHHHHh.',
      '.......HHHHHHhh.',
      '.......sSHHHHhh.',
      '.......ssHHHHHh.',
      '........HhHHHHh.',
      '.........HHhHHh.',
      '........hHHHhHh.',
      '.........hHHhh..',
      '..........hh....',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHhHHHHHhHHhh.',
      '.HHHHHHHHHHHHhh.',
      '.HhHHHHhHHHHHhh.',
      '.HHHHHHHHHHHhHh.',
      '..HHhHHHHHhHHh..',
      '..hHHHHhHHHHhh..',
      '...hHHhhHHhhh...',
      '....hh....hh....',
    ]),
  },
  topknot: {
    extra: t(0, [
      '.....H.HH.H.....',
      '......HLHh......',
      '......RRRh......',
    ]),
    extraSideDx: 1,
    front: t(3, [...TOP_FRONT,
      '.HH..........hh.',
      '.Hh..........hh.',
      '..h...........h.',
    ]),
    side: t(3, [...TOP_SIDE,
      '..HHHHHHHHHHHHh.',
      '........HHHHHhh.',
      '.......sSHHHHh..',
      '.......ssHHHh...',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HHHHHHHHHHHHhh.',
      '..HHHHHHHHHHhh..',
      '...hHHHHHHHHh...',
      '....hhhhhhhh....',
    ]),
  },
  pixie: {
    front: t(3, [...TOP_FRONT,
      '.HHHHHHHHHh.Hhh.',
      '.Hh..hh......h..',
      '..h.............',
    ]),
    side: t(3, [...TOP_SIDE,
      '.HHHHHHHHHHHHHh.',
      '..h.....HHHHHh..',
      '.......sSHHHh...',
      '.......ssHHh....',
    ]),
    back: t(3, [...TOP_FRONT,
      '.HHHHHHHHHHHHHh.',
      '.HhHHHHHHHHHHhh.',
      '..hHHHHHHHHHh...',
      '...hhhhhhhhhh...',
    ]),
  },
};

// ---------------------------------------------------------------- hats
// prettier-ignore
const HAT = {
  straw: {
    front: t(2, [
      '.....YYZYY......',
      '....YYYYYZYY....',
      '....RRRRRRRR....',
      '.YYZYYYZYYYZYYY.',
      '..ZZZZZZZZZZZZ..',
    ]),
    side: t(2, [
      '....YYZYYY......',
      '...YYYYZYYY.....',
      '...RRRRRRRR.....',
      '.YYZYYYZYYYZYYY.',
      '..ZZZZZZZZZZZZ..',
    ]),
  },
  cap: {
    front: t(3, [
      '.....QQQQQQ.....',
      '....QQQQQQQQ....',
      '...QQQQWWQQQQ...',
      '..QQQQQQQQQQQq..',
      '..qqqqqqqqqqqq..',
    ]),
    side: t(3, [
      '.....QQQQQQ.....',
      '....QQQQQQQQ....',
      '...QQQQQQQQQq...',
      '..QQQQQQQQQQQq..',
      '.qqqqq..........',
    ]),
    back: t(3, [
      '.....QQQQQQ.....',
      '....QQQQQQQQ....',
      '...QQQQQQQQQQ...',
      '..QQQQQQQQQQQq..',
      '..qqqqq..qqqqq..',
    ]),
  },
  kerchief: {
    front: t(3, [
      '.....QQQQQQ.....',
      '...QQQQeQQQQQ...',
      '..QQeQQQQQeQQq..',
      '.QQQQQQeQQQQQqq.',
      '.qqqqqqqqqqqqqq.',
    ]),
    side: t(3, [
      '.....QQQQQQ.....',
      '...QQQQQQeQQ....',
      '..QQeQQQQQQQQq..',
      '..QQQQQQeQQQQqq.',
      '..qqqqqqqqqQQqq.',
      '...........QQq..',
      '............qQ..',
      '............q...',
    ]),
    back: t(3, [
      '.....QQQQQQ.....',
      '...QQQeQQQQQQ...',
      '..QQQQQQQeQQQq..',
      '.QQeQQQQQQQQQqq.',
      '.QQQQQQeQQQQQqq.',
      '..qQQQQQQQQQqq..',
      '....qQQQQQQq....',
      '......QQQq......',
      '.......q........',
    ]),
  },
  beanie: {
    front: t(1, [
      '.......QQ.......',
      '......QQQq......',
      '.....QQQQQQ.....',
      '...QQQQQQQQQQ...',
      '..QQQQQQQQQQQq..',
      '.qQqQqQqQqQqQqq.',
      '.qqqqqqqqqqqqqq.',
    ]),
    side: t(1, [
      '........QQ......',
      '.......QQQq.....',
      '.....QQQQQQ.....',
      '...QQQQQQQQQQ...',
      '..QQQQQQQQQQQq..',
      '.qQqQqQqQqQqQqq.',
      '.qqqqqqqqqqqqqq.',
    ]),
    back: t(1, [
      '.......QQ.......',
      '......QQQq......',
      '.....QQQQQQ.....',
      '...QQQQQQQQQQ...',
      '..QQQQQQQQQQQq..',
      '.QQQQQQQQQQQQQq.',
      '.qQqQqQqQqQqQqq.',
      '.qqqqqqqqqqqqqq.',
    ]),
  },
  // ---- M7
  sunhat: {
    front: t(1, [
      '......wwww......',
      '....wwwwwwwz....',
      '....wwwwwwwz....',
      '....XXXXXXXX....',
      'wwwwwwwwwwwwwwzz',
      '.zzwwwwwwwwwwzz.',
      '..z..........z..',
    ]),
    side: t(1, [
      '.....wwww.......',
      '...wwwwwwwz.....',
      '...wwwwwwwz.....',
      '...XXXXXXXX.....',
      'wwwwwwwwwwwwwwz.',
      '.zzwwwwwwwwwzz..',
      '..z.........z...',
    ]),
    back: t(1, [
      '......wwww......',
      '....wwwwwwwz....',
      '....wwwwwwwz....',
      '....XXXXXXXX....',
      'wwwwwwwwwwwwwwzz',
      '.zzwwwwwwwwwwzz.',
      '..z..........z..',
    ]),
  },
  beret: {
    front: t(2, [
      '........q.......',
      '....QQQQQQQQ....',
      '..QQQQQQQQQQQq..',
      '.QQQQQQQQQQQQQqq',
      '..qqqqqqqqqqqqq.',
    ]),
    side: t(2, [
      '.......q........',
      '...QQQQQQQQ.....',
      '.QQQQQQQQQQQq...',
      'QQQQQQQQQQQQQqq.',
      '.qqqqqqqqqqqqq..',
    ]),
    back: t(2, [
      '.......q........',
      '....QQQQQQQQ....',
      '..QQQQQQQQQQQq..',
      'qQQQQQQQQQQQQQq.',
      '.qqqqqqqqqqqqq..',
    ]),
  },
  woolcap: {
    front: t(2, [
      '.....XXXXXX.....',
      '...XXXXXXXXXX...',
      '..XXXXXXXXXXXx..',
      '.XXXXXXXXXXXXXx.',
      '.xXxXxXxXxXxXxx.',
      '.xx..........xx.',
      '.xx..........xx.',
      '..x..........x..',
    ]),
    side: t(2, [
      '.....XXXXXX.....',
      '...XXXXXXXXXX...',
      '..XXXXXXXXXXXx..',
      '.XXXXXXXXXXXXXx.',
      '.xXxXxXxXxXxXxx.',
      '.......xxx......',
      '.......xxx......',
      '........x.......',
    ]),
    back: t(2, [
      '.....XXXXXX.....',
      '...XXXXXXXXXX...',
      '..XXXXXXXXXXXx..',
      '.XXXXXXXXXXXXXx.',
      '.XXXXXXXXXXXXXx.',
      '.xXxXxXxXxXxXxx.',
      '.xx..........xx.',
      '..x..........x..',
    ]),
  },
  flowercrown: {
    front: t(4, [
      '..rlylblrlylbl..',
      '.llrllyllbllrll.',
    ]),
    side: t(4, [
      '..rlylblrlyl....',
      '.llrllyllbll....',
    ]),
    back: t(4, [
      '..lblylrlblylr..',
      '.llyllrllbllyll.',
    ]),
  },
  bandana: {
    front: t(6, [
      '.XXXeXXXXeXXXxx.',
      '.xxxxxxxxxxxxxxX',
      '..............xX',
      '...............x',
    ]),
    side: t(6, [
      '.XXXeXXXXeXXXXx.',
      '.xxxxxxxxxxxxXXx',
      '.............xXx',
      '..............xX',
      '...............x',
    ]),
    back: t(6, [
      '.XXXeXXXXeXXXXx.',
      '.xxxxxxXXxxxxxx.',
      '.......XxX......',
      '......xX.Xx.....',
      '......x...x.....',
    ]),
  },
};

// ---------------------------------------------------------------- M7 accessories (drawn after the hair, under hats)
// prettier-ignore
const ACCESSORY = {
  scarf: {
    front: t(16, [
      '....XXXXXXXx....',
      '....xXXXXXxx....',
      '.....Xx.........',
      '.....Xx.........',
      '.....xx.........',
    ]),
    side: t(16, [
      '.....XXXXx......',
      '.....xXXXXx.....',
      '.........Xx.....',
      '.........xX.....',
      '..........x.....',
    ]),
    back: t(16, [
      '....XXXXXXXx....',
      '....xXXXXXxx....',
      '..........Xx....',
      '..........Xx....',
      '..........xx....',
    ]),
  },
  earrings: {
    front: t(14, [
      '..W..........W..',
      '..W..........W..',
    ]),
    side: t(14, [
      '........W.......',
      '........W.......',
    ]),
    back: t(14, [
      '..W..........W..',
    ]),
  },
  flowerpin: {
    front: t(6, [
      '............r...',
      '...........ryr..',
      '............rl..',
    ]),
    side: t(7, [
      '..........r.....',
      '.........ryr....',
      '..........rl....',
    ]),
    back: t(6, [
      '...r............',
      '..ryr...........',
      '..lr............',
    ]),
  },
  satchelstrap: {
    front: t(17, [
      '....J...........',
      '.....J..........',
      '......J.........',
      '.......J........',
      '........J.......',
      '.........J......',
      '.........JJJJ...',
      '.........JWJU...',
      '.........UUUU...',
    ]),
    side: t(17, [
      '.......J........',
      '.......J........',
      '........J.......',
      '........J.......',
      '.........J......',
      '.........J......',
      '........JJJJ....',
      '........JWJU....',
      '........UUUU....',
    ]),
    back: t(17, [
      '...........J....',
      '..........J.....',
      '.........J......',
      '........J.......',
      '.......J........',
      '......J.........',
      '...JJJJ.........',
      '...JJJU.........',
      '...UUUU.........',
    ]),
  },
};

// ---------------------------------------------------------------- beards & glasses (drawn over the face)
// prettier-ignore
const BEARD = {
  full: {
    front: t(11, [
      '..H..........H..',
      '..HH........HH..',
      '..HHH.HHHH.HHh..',
      '...HHHHMMHHHh...',
      '....hHHHHHHh....',
      '.....hHHHHh.....',
    ]),
    side: t(11, [
      '..........H.....',
      '.........HH.....',
      '..HHH...HHH.....',
      '..HMHHHHHHh.....',
      '...hHHHHHh......',
      '....hHHHh.......',
    ]),
  },
  mustache: {
    front: t(13, [
      '.....HHHHHH.....',
      '.....h.MM.h.....',
    ]),
    side: t(13, [
      '.HHHh...........',
      '..hM............',
    ]),
  },
  stubble: {
    front: t(12, [
      '..u..........u..',
      '..u.u......u.u..',
      '...u.u.u.u.u....',
      '....u.u.u.uu....',
    ]),
    side: t(12, [
      '.........u......',
      '..u.u.u.u.......',
      '...u.u.u.u......',
      '....u.u.u.......',
    ]),
  },
};
// prettier-ignore
const GLASSES = {
  front: t(10, [
    '...g..gggg..g...',
    '...g..g..g..g...',
    '...gggg..gggg...',
  ]),
  side: t(10, [
    '.gggg.g.........',
    '.g..g...........',
    '.gggg...........',
  ]),
};

// ---------------------------------------------------------------- bodies
// prettier-ignore
const TORSO = {
  front: t(16, [
    '......ssss......',
    '...CCCKKKKCCc...',
    '....KCCKKCCc....',
    '....KCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCcc....',
    '....cCCCCCcc....',
    '....TTTTTTTT....',
  ]),
  back: t(16, [
    '......ssss......',
    '...CCCCCCCCCc...',
    '....KCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCcc....',
    '....cCCCCCcc....',
    '....TTTTTTTT....',
  ]),
  side: t(16, [
    '......sss.......',
    '.....CCCCCc.....',
    '....KCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCCc....',
    '....CCCCCCcc....',
    '....cCCCCCcc....',
    '....TTTTTTTT....',
  ]),
};

// Overlays drawn on top of the torso for each outfit.
// prettier-ignore
const OUTFIT = {
  tee: {},
  overalls: {
    front: t(17, [
      '.....O....O.....',
      '.....O....O.....',
      '.....W....W.....',
      '.....OOOOOo.....',
      '.....OOOOOo.....',
      '....OOOOOOOo....',
      '....OOOOOOOo....',
      '....OOOOOOOO....',
    ]),
    back: t(17, [
      '.....O....O.....',
      '......O..O......',
      '.......OO.......',
      '......O..O......',
      '.....O....O.....',
      '....OOOOOOOo....',
      '....OOOOOOOo....',
      '....OOOOOOOO....',
    ]),
    side: t(17, [
      '.......O........',
      '.......O........',
      '.......W........',
      '....OOOO........',
      '....OOOO........',
      '....OOOOOOOo....',
      '....OOOOOOOo....',
      '....OOOOOOOO....',
    ]),
    legs: 'accent',
  },
  vest: {
    front: t(17, [
      '...VVV....VVv...',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....vvv..vvv....',
    ]),
    back: t(17, [
      '...VVVVVVVVVv...',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....vvvvvvvv....',
    ]),
    side: t(17, [
      '......VVVVv.....',
      '......VVVVVv....',
      '......VVVVVv....',
      '......VVVVVv....',
      '......VVVVVv....',
      '......VVVVVv....',
      '......vvvvvv....',
    ]),
  },
  dress: {
    skirtFront: t(24, [
      '....DDDDDDDD....',
      '...DDDDDDDDDd...',
      '...DDDdDDDDDd...',
      '..DDDDDDDDDDdd..',
    ]),
    skirtSide: t(24, [
      '....DDDDDDDD....',
      '....DDDDDDDDd...',
      '...DDDDDDDDDd...',
      '...DDDDDDDDDdd..',
    ]),
    legs: 'skin',
  },
  apron: {
    front: t(17, [
      '......VVVV......',
      '......VVVV......',
      '.....VVVVVv.....',
      '.....VVVVVv.....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....vvvvvvvv....',
    ]),
    back: t(17, [
      '.....V....V.....',
      '......V..V......',
      '.......VV.......',
      '......V..V......',
      '.....V....V.....',
      '................',
      '................',
      '......VVVV......',
    ]),
    side: t(17, [
      '....VV..........',
      '....VV..........',
      '....VVV.........',
      '....VVVv........',
      '....VVVv........',
      '....VVVv........',
      '....VVVv........',
      '....VVVv........',
      '...VVVVv........',
      '...vvvvv........',
    ]),
  },
  coat: {
    sleeves: 'accent',
    front: t(17, [
      '...VVV....VVv...',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....VVVW.VVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....VVVVVVVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....vvv..vvv....',
    ]),
    back: t(17, [
      '...VVVVVVVVVv...',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVvvvvVv....',
      '....VVVVvVVv....',
      '....VVVVvVVv....',
      '....vvvv.vvv....',
    ]),
    side: t(17, [
      '.....VVVVVv.....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....vvvvvvvv....',
    ]),
  },
  // ---- M7
  jumper: {
    sleeves: 'accent',
    front: t(17, [
      '...VVVKKKKVVv...',
      '....VVVVVVVv....',
      '....VVvVVvVv....',
      '....VVVVVVVv....',
      '....VVvVVvVv....',
      '....VVVVVVVv....',
      '....vVvVvVvv....',
      '....vvvvvvvv....',
    ]),
    back: t(17, [
      '...VVVVVVVVVv...',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....vVvVvVvv....',
      '....vvvvvvvv....',
    ]),
    side: t(17, [
      '.....VVVVVv.....',
      '....VVVVVVVv....',
      '....VVvVVvVv....',
      '....VVVVVVVv....',
      '....VVvVVvVv....',
      '....VVVVVVVv....',
      '....vVvVvVvv....',
      '....vvvvvvvv....',
    ]),
  },
  tunic: {
    front: t(17, [
      '...VVVKKVVVVv...',
      '....VVVKVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....TTTWTTTT....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '...VVVVVVVVvv...',
      '...vvvvvvvvvv...',
    ]),
    back: t(17, [
      '...VVVVVVVVVv...',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....TTTTTTTT....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '...VVVVVVVVvv...',
      '...vvvvvvvvvv...',
    ]),
    side: t(17, [
      '.....VVVVVv.....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....TTTTTTTT....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVVv...',
      '....vvvvvvvvv...',
    ]),
  },
  jacket: {
    sleeves: 'accent',
    front: t(17, [
      '...VVVv..vVVv...',
      '....VVv..vVv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....vvV..Vvv....',
      '....VVV..VVv....',
      '....VVV..VVv....',
      '....vvv..vvv....',
    ]),
    back: t(17, [
      '...VVVVVVVVVv...',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVvvVVv....',
      '....vvvvvvvv....',
    ]),
    side: t(17, [
      '.....vVVVVv.....',
      '....vVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VvvVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....vvvvvvvv....',
    ]),
  },
  smock: {
    sleeves: 'accent',
    front: t(17, [
      '...VVeeeeeeVv...',
      '....VVeeeeVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VvvvVVVv....',
      '....VvVvVVVv....',
      '...VVvvvVVVVv...',
      '...VVVVVVVVVv...',
      '...vvvvvvvvvv...',
    ]),
    back: t(17, [
      '...VVeeeeeeVv...',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '...VVVVVVVVVv...',
      '...VVVVVVVVVv...',
      '...vvvvvvvvvv...',
    ]),
    side: t(17, [
      '.....eeeeVv.....',
      '....VVeeVVVv....',
      '....VVVVVVVv....',
      '....VVVVVVVv....',
      '....VvvvVVVv....',
      '....VvVvVVVv....',
      '...VVvvvVVVVv...',
      '...VVVVVVVVVv...',
      '...vvvvvvvvvv...',
    ]),
  },
};

// prettier-ignore
const ARMS_FRONT = {
  left: t(18, ['..Aa', '..Aa', '..Ss', '..Ss', '..Ss', '..ss']),
  right: t(18, ['............aa', '............aa', '............ss', '............ss', '............ss', '............ss']),
};
// prettier-ignore
const ARM_SIDE = t(18, [
  '......Aa........',
  '......Aa........',
  '......Aa........',
  '......Ss........',
  '......Ss........',
  '......ss........',
]);

// prettier-ignore
const LEGS_FRONT = [
  t(25, [
    '....PPPpPPPp....',
    '....PPPpPPPp....',
    '....PPp..PPp....',
    '....GFF..GFF....',
    '....fff..fff....',
  ]),
  t(25, [
    '....PPPpPPPp....',
    '....PPp.PPPp....',
    '....GFF..PPp....',
    '....fff..GFF....',
    '.........fff....',
  ]),
  null, // = frame 0
  t(25, [
    '....PPPpPPPp....',
    '....PPPp.PPp....',
    '....PPp..GFF....',
    '....GFF..fff....',
    '....fff.........',
  ]),
];
// prettier-ignore
const LEGS_SIDE = [
  t(25, [
    '.....PPPPPp.....',
    '.....PPPPPp.....',
    '.....PPPPpp.....',
    '....GFFFFf......',
    '....ffffff......',
  ]),
  t(25, [
    '.....PPPPPp.....',
    '....PPp..PPp....',
    '...PPp....PPp...',
    '..GFFf....GFFf..',
    '..ffff....ffff..',
  ]),
  null,
  t(25, [
    '.....pppPPP.....',
    '....ppp..PPP....',
    '...ppp....PPP...',
    '..ffff....GFFf..',
    '..ffff....ffff..',
  ]),
];

// ---------------------------------------------------------------- composition
/** Letter → colour map for a look (shared with gfx/portraits.js). */
export function lookColours(look) {
  return colourFor({ ...DEFAULT_LOOK, ...look });
}

function colourFor(look) {
  const outfit = OUTFIT[look.outfit] || OUTFIT.tee;
  const legs = outfit.legs === 'accent' ? look.accent : outfit.legs === 'skin' ? look.skin : look.pants;
  const cap = look.capColor || '#c95a4a';
  const sleeve = outfit.sleeves === 'accent' ? look.accent : look.shirt;
  return {
    S: look.skin, s: shade(look.skin, -0.16), E: '#2a1f33', e: '#fdf8ee', I: look.eyes, B: '#ef9a92', M: shade(look.skin, -0.36),
    H: look.hair, h: shade(look.hair, -0.3), L: shade(look.hair, 0.28), R: P.cloth,
    C: look.shirt, c: shade(look.shirt, -0.2), K: shade(look.shirt, 0.18), A: shade(sleeve, -0.04), a: shade(sleeve, -0.24),
    T: shade(look.pants, -0.45), P: legs, p: shade(legs, -0.22), F: look.shoes, f: shade(look.shoes, -0.32), G: shade(look.shoes, 0.3),
    O: look.accent, o: shade(look.accent, -0.22), W: '#e8c050', V: look.accent, v: shade(look.accent, -0.25),
    D: look.shirt, d: shade(look.shirt, -0.2),
    Y: '#ecc874', Z: '#c79d4a', Q: cap, q: shade(cap, -0.3),
    j: shade(look.skin, 0.16), u: mix(look.skin, look.hair, 0.5), g: '#8c7c84',
    // M7 accessories and new hats
    X: look.accent, x: shade(look.accent, -0.25), J: '#8a5a32', U: '#5e3a20', w: '#f1e6cc', z: '#cdbf9e',
    r: '#ee8fa8', y: '#f3d35b', b: '#7a9ad0', l: '#4f8c59',
  };
}

/** Blend two hex colours (t = 0 → a, 1 → b). */
function mix(a, b, t) {
  const na = parseInt(a.slice(1), 16);
  const nb = parseInt(b.slice(1), 16);
  const ch = (n, s) => (n >> s) & 255;
  return '#' + [16, 8, 0].map((s) => Math.round(ch(na, s) + (ch(nb, s) - ch(na, s)) * t).toString(16).padStart(2, '0')).join('');
}

function stamp(grid, tpl, dx = 0, dy = 0) {
  if (!tpl) return;
  tpl.rows.forEach((row, i) => {
    const y = tpl.y + i + dy;
    if (y < 0 || y >= FRAME_H) return;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const gx = x + dx;
      if (ch !== '.' && gx >= 0 && gx < FRAME_W) grid[y][gx] = ch;
    }
  });
}

/** Letter grid for one frame (facing left for side views). Exposed for tests. */
export function frameGrid(look, dir, f, { blink = false } = {}) {
  const build = look.build === 'child' || look.build === 'elder' ? look.build : 'adult';
  if (build === 'adult') return composeGrid(look, dir, f, blink, f % 2);
  const view = dir === 'down' ? 'front' : dir === 'up' ? 'back' : 'side';
  if (build === 'elder') return stoop(composeGrid(look, dir, f, blink, f % 2), view, f % 2);
  return childGrid(composeGrid(look, dir, f, blink, 0), f % 2);
}

const blankGrid = () => Array.from({ length: FRAME_H }, () => Array(FRAME_W).fill('.'));

/**
 * Child build: same head, shorter body. Rows of the unbobbed adult grid are re-stacked:
 * head 0..15 → 5..20, torso rows [16,17,18,23,24] → 21..25, legs 26..29 stay. Stride bob = 1px drop of the upper body.
 */
function childGrid(src, bob) {
  const out = blankGrid();
  const put = (from, to) => { out[to] = src[from].slice(); };
  for (let y = 0; y <= 15; y++) put(y, y + 5);
  [16, 17, 18, 23, 24].forEach((from, i) => put(from, 21 + i));
  for (let y = 26; y <= 29; y++) put(y, y);
  if (bob) {
    for (let y = 25; y >= 1; y--) out[y] = out[y - 1];
    out[0] = Array(FRAME_W).fill('.');
  }
  return out;
}

/** Elder build: head and neck dip 1px (and lean 1px forward in side view). */
function stoop(grid, view, bob) {
  const last = 15 + bob;
  const dx = view === 'side' ? -1 : 0;
  for (let y = last; y >= 0; y--) {
    const row = grid[y];
    const shifted = Array(FRAME_W).fill('.');
    for (let x = 0; x < FRAME_W; x++) {
      const gx = x + dx;
      if (row[x] !== '.' && gx >= 0 && gx < FRAME_W) shifted[gx] = row[x];
    }
    // keep the body row under the chin; the head row lands on top of it
    const below = grid[y + 1];
    grid[y + 1] = y + 1 > last ? below.map((c, x) => (shifted[x] !== '.' ? shifted[x] : c)) : shifted;
  }
  grid[0] = Array(FRAME_W).fill('.');
  return grid;
}

function composeGrid(look, dir, f, blink, bob) {
  const grid = blankGrid();
  const view = dir === 'down' ? 'front' : dir === 'up' ? 'back' : 'side';
  const style = HAIR[look.hairStyle] ? look.hairStyle : 'short';
  const hat = look.hat ? HAT[look.hat] : null;
  const outfit = OUTFIT[look.outfit] || OUTFIT.tee;

  if (view === 'side') {
    stamp(grid, LEGS_SIDE[f] || LEGS_SIDE[0]);
    stamp(grid, TORSO.side, 0, bob);
    stamp(grid, outfit.side, 0, bob);
    stamp(grid, outfit.skirtSide, 0, bob);
    stamp(grid, ARM_SIDE, f === 1 ? -2 : f === 3 ? 2 : 0, bob);
  } else {
    stamp(grid, LEGS_FRONT[f] || LEGS_FRONT[0]);
    stamp(grid, TORSO[view], 0, bob);
    stamp(grid, outfit[view], 0, bob);
    stamp(grid, outfit.skirtFront, 0, bob);
    const swing = f === 1 ? 1 : f === 3 ? -1 : 0;
    stamp(grid, ARMS_FRONT.left, 0, bob + swing);
    stamp(grid, ARMS_FRONT.right, 0, bob - swing);
  }
  stamp(grid, FACE[view], 0, bob);
  if (blink && view !== 'back') closeEyes(grid, bob);
  const beard = look.beard ? BEARD[look.beard] : null;
  if (beard && view !== 'back') stamp(grid, beard[view], 0, bob);
  stamp(grid, HAIR[style][view], 0, bob);
  if (HAIR[style].extra && !hat) stamp(grid, HAIR[style].extra, view === 'side' ? HAIR[style].extraSideDx ?? 3 : 0, bob);
  const acc = look.accessory ? ACCESSORY[look.accessory] : null; // M7
  if (acc) stamp(grid, acc[view] || acc.front, 0, bob);
  if (look.glasses && view !== 'back') stamp(grid, GLASSES[view], 0, bob);
  if (hat) stamp(grid, hat[view] || hat.front, 0, bob);
  return grid;
}

/** Blink: eye becomes a single lash line on the middle eye row. */
function closeEyes(grid, bob) {
  for (let y = 10 + bob; y <= 12 + bob; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const ch = grid[y][x];
      if (ch === 'E') grid[y][x] = 'S';
      else if (ch === 'e' || ch === 'I') grid[y][x] = y === 11 + bob ? 'E' : 'S';
    }
  }
}

function frameCanvas(look, dir, f, opts) {
  const colours = colourFor(look);
  const grid = frameGrid(look, dir, f, opts);
  const c = paint(FRAME_W, FRAME_H, (ctx) => {
    for (let y = 0; y < FRAME_H; y++) {
      for (let x = 0; x < FRAME_W; x++) {
        const ch = grid[y][x];
        if (ch === '.') continue;
        ctx.fillStyle = colours[ch] || '#ff00ff';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });
  selOutline(c);
  return dir === 'right' ? mirror(c) : c;
}

const cache = new Map();

/**
 * Sprite sheet for a look: 4 walk frames x 4 directions, plus a blink row (standing pose).
 * draw(ctx, dir, frame, feetX, feetY, { blink })
 */
export function characterSheet(look = {}) {
  const full = { ...DEFAULT_LOOK, ...look };
  const key = JSON.stringify(full);
  if (cache.has(key)) return cache.get(key);
  const sheet = paint(FRAME_W * 4, FRAME_H * 5, (ctx) => {
    DIR_ORDER.forEach((dir, row) => {
      for (let f = 0; f < 4; f++) ctx.drawImage(frameCanvas(full, dir, f), f * FRAME_W, row * FRAME_H);
      ctx.drawImage(frameCanvas(full, dir, 0, { blink: true }), row * FRAME_W, 4 * FRAME_H);
    });
  });
  const res = {
    canvas: sheet,
    draw(ctx, dir, f, x, y, { blink = false } = {}) {
      const row = Math.max(0, DIR_ORDER.indexOf(dir));
      const useBlink = blink && f % 2 === 0;
      const sx = useBlink ? row * FRAME_W : (f % 4) * FRAME_W;
      const sy = useBlink ? 4 * FRAME_H : row * FRAME_H;
      ctx.drawImage(sheet, sx, sy, FRAME_W, FRAME_H, Math.round(x - 8), Math.round(y - 30), FRAME_W, FRAME_H);
    },
  };
  cache.set(key, res);
  return res;
}

/** Template sanity check (row widths, every style has every view). Used by tests. */
export function templateErrors() {
  const errs = [];
  const exact = (name, tpl) => tpl && tpl.rows.forEach((r, i) => r.length !== FRAME_W && errs.push(`${name} row ${i} is ${r.length}, expected 16`));
  Object.entries(FACE).forEach(([k, v]) => exact(`FACE.${k}`, v));
  Object.entries(TORSO).forEach(([k, v]) => exact(`TORSO.${k}`, v));
  LEGS_FRONT.forEach((v, i) => exact(`LEGS_FRONT[${i}]`, v));
  LEGS_SIDE.forEach((v, i) => exact(`LEGS_SIDE[${i}]`, v));
  exact('ARM_SIDE', ARM_SIDE);
  for (const [k, tpl] of Object.entries(HAIR)) {
    for (const v of ['front', 'side', 'back']) if (!tpl[v]) errs.push(`HAIR.${k} missing ${v}`);
    for (const v of ['front', 'side', 'back', 'extra']) exact(`HAIR.${k}.${v}`, tpl[v]);
  }
  for (const [k, tpl] of Object.entries(HAT)) for (const v of ['front', 'side', 'back']) exact(`HAT.${k}.${v}`, tpl[v]);
  for (const [k, tpl] of Object.entries(OUTFIT)) for (const v of ['front', 'side', 'back', 'skirtFront', 'skirtSide']) exact(`OUTFIT.${k}.${v}`, tpl[v]);
  for (const [k, tpl] of Object.entries(BEARD)) for (const v of ['front', 'side']) exact(`BEARD.${k}.${v}`, tpl[v]);
  for (const v of ['front', 'side']) exact(`GLASSES.${v}`, GLASSES[v]);
  for (const [k, tpl] of Object.entries(ACCESSORY)) for (const v of ['front', 'side', 'back']) {
    if (!tpl[v]) errs.push(`ACCESSORY.${k} missing ${v}`);
    exact(`ACCESSORY.${k}.${v}`, tpl[v]);
  }
  for (const k of ACCESSORY_IDS) if (k && !ACCESSORY[k]) errs.push(`ACCESSORY_IDS lists ${k} but ACCESSORY has no template`);
  for (const k of HAIR_STYLES) if (!HAIR[k]) errs.push(`HAIR_STYLES lists ${k} but HAIR has no template`);
  for (const k of HATS) if (k && !HAT[k]) errs.push(`HATS lists ${k} but HAT has no template`);
  for (const k of OUTFITS) if (!OUTFIT[k]) errs.push(`OUTFITS lists ${k} but OUTFIT has no template`);
  return errs;
}
