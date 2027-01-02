// Registry of every map. Maps are built lazily (World caches them) and are pure data.
import { farm } from './farm.js';
import { village } from './village.js';
import { farmhouse, store, smithy, carpenter, clinic, tavern, coop, barn, lodge, greenhouse, shed, archive } from './interiors.js';
import { hearthwood } from './hearthwood.js';
import { ridge } from './ridge.js';
import { green } from './green.js';
import { rise } from './rise.js';
import { wendmouth } from './wendmouth.js'; // the coast where the Wend meets the sea
import { dell } from './dell.js'; // Glimmer Dell, the hidden glade north of Hearthwood

export const MAP_DEFS = { farm, village, farmhouse, store, smithy, carpenter, clinic, tavern, hearthwood, coop, barn, ridge, green, rise, lodge, greenhouse, shed, archive, wendmouth, dell }; // M6: World passes today's festival to green/rise; M7: the farmhouse tier

export const START = { map: 'farm', spawn: 'start' };
