// M8 audio: public entry points (see docs/M8_CONTRACTS.md).
export { AudioEngine, DEFAULT_VOLUMES, BUS_TRIM, scheduleMusic } from './AudioEngine.js';
export { AudioDirector, MUSIC_RULES, AMBIENCE_RULES, EVENT_SFX, animalSfx, snapshot, pickTrack, pickAmbience } from './AudioDirector.js';
export { SFX, SFX_IDS } from './sfx.js';
export { TRACKS, TRACK_IDS } from './music.js';
export { LAYER_IDS } from './ambience.js';
