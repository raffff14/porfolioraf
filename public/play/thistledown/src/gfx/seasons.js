// Seasonal palettes for ground and vegetation. The renderer re-bakes ground when the season changes.
export const SEASONS = ['spring', 'summer', 'fall', 'winter'];

export const GROUND = {
  spring: {
    grass: ['#5aa84a', '#64b250', '#6dba55', '#78c25c'], // ramp dark→light (patch variation)
    grassDark: '#47923f',
    grassDeep: '#3a7c39',
    grassLight: '#93d16a',
    tuft: ['#3f8a3c', '#4f9e44', '#8fce66'],
    flowers: ['#f3d35b', '#ee8fa8', '#fbf6ea', '#b48ae0', '#7ab0f0'],
    snow: false,
  },
  summer: {
    grass: ['#4c9a40', '#559f43', '#5ea847', '#68b04c'],
    grassDark: '#3f8638',
    grassDeep: '#336f31',
    grassLight: '#82c25a',
    tuft: ['#357a34', '#46903e', '#7fbd57'],
    flowers: ['#f3d35b', '#f08a3c', '#fbf6ea', '#e05a6a'],
    snow: false,
  },
  fall: {
    grass: ['#8a9a44', '#949f48', '#9ea84c', '#a8ae52'],
    grassDark: '#78863c',
    grassDeep: '#646f33',
    grassLight: '#c2b866',
    tuft: ['#6e7a36', '#82903f', '#c9a95a'],
    flowers: ['#e0843a', '#c9533e', '#e8c050'],
    snow: false,
  },
  winter: {
    grass: ['#dfe8f0', '#e6eef4', '#edf3f7', '#f4f8fa'],
    grassDark: '#c4d2e2',
    grassDeep: '#aebfd4',
    grassLight: '#ffffff',
    tuft: ['#b9c9dc', '#c9d6e4', '#ffffff'],
    flowers: [],
    snow: true,
  },
};

/** Tree canopy ramps: [deep, dark, mid, light, highlight] */
export const LEAVES = {
  spring: {
    oak: ['#245a34', '#2f7440', '#3e8f4a', '#57a957', '#80c56a'],
    birch: ['#3f7a34', '#55923d', '#6dab48', '#8cc457', '#b4dc78'],
    pine: ['#1f4c3a', '#28624a', '#317656', '#428d63', '#5ea476'],
    blossom: ['#f2a7bd', '#fbd3df'],
  },
  summer: {
    oak: ['#1f4f2e', '#296838', '#357f42', '#479a4d', '#6bb85e'],
    birch: ['#356b2e', '#467f35', '#5a983f', '#74b04b', '#98c862'],
    pine: ['#1b4535', '#245a44', '#2c6c4f', '#3a835c', '#529a6c'],
    blossom: null,
  },
  fall: {
    oak: ['#6e2f1e', '#963f22', '#bf5a26', '#de8132', '#f0ac4a'],
    birch: ['#7a5a1a', '#a17a20', '#c99a2a', '#e2bb3c', '#f4d86a'],
    pine: ['#1f4a3a', '#2a5e48', '#336f52', '#40825d', '#58976d'],
    blossom: null,
  },
  winter: {
    oak: null, // bare
    birch: null,
    pine: ['#1d4536', '#255644', '#2e6750', '#3a7a5c', '#4e8e6c'],
    blossom: null,
  },
};
