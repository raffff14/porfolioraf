// Ground tile types. Pure data.
export const T = {
  VOID: 0,
  GRASS: 1,
  DIRT: 2,
  SAND: 3,
  WATER: 4,
  STONE: 5, // cobbled plaza
  BRIDGE: 6,
  FLOOR_WOOD: 7,
  FLOOR_STONE: 8,
  FLOOR_TILE: 9,
  WALL: 10,
  DEEP_GRASS: 11, // darker meadow grass, walkable
  // M5
  CAVE_FLOOR: 12, // mine floor; palette follows map.mine.tier (0 earth, 1 frost, 2 ember)
  CAVE_WALL: 13,
  CLIFF: 14, // mountain rock face (Greystone Ridge)
};

export const TILE_INFO = {
  [T.VOID]: { name: 'void', solid: true, mini: '#120d18' },
  [T.GRASS]: { name: 'grass', solid: false, mini: '#68b452' },
  [T.DIRT]: { name: 'dirt', solid: false, mini: '#c99c63' },
  [T.SAND]: { name: 'sand', solid: false, mini: '#ead69c' },
  [T.WATER]: { name: 'water', solid: true, mini: '#4a8fd0' },
  [T.STONE]: { name: 'cobble', solid: false, mini: '#b9b2aa' },
  [T.BRIDGE]: { name: 'bridge', solid: false, mini: '#9c6b43' },
  [T.FLOOR_WOOD]: { name: 'wood floor', solid: false, mini: '#b88358' },
  [T.FLOOR_STONE]: { name: 'stone floor', solid: false, mini: '#a8a2a0' },
  [T.FLOOR_TILE]: { name: 'tile floor', solid: false, mini: '#d9cbb0' },
  [T.WALL]: { name: 'wall', solid: true, mini: '#7a5a46' },
  [T.DEEP_GRASS]: { name: 'meadow', solid: false, mini: '#4e9a45' },
  [T.CAVE_FLOOR]: { name: 'cave floor', solid: false, mini: '#6e5a4c' },
  [T.CAVE_WALL]: { name: 'cave wall', solid: true, mini: '#2e2530' },
  [T.CLIFF]: { name: 'cliff', solid: true, mini: '#8a8290' },
};

export const isOutdoorGround = (t) => t === T.GRASS || t === T.DEEP_GRASS;
export const isFloor = (t) => t === T.FLOOR_WOOD || t === T.FLOOR_STONE || t === T.FLOOR_TILE;
