// Crop definitions. Pure data. Growth: `stages` = days spent in each visual stage before maturity.
// shape guides the art: root | leafy | bush | vine | stalk | flower | fruit
export const CROPS = {
  // Spring
  radish: { name: 'Radish', seed: 'radish_seeds', produce: 'radish', seasons: ['spring'], stages: [1, 1, 1, 1], regrow: 0, yield: [1, 1], extra: 0.05, shape: 'root', leaf: '#5fae4f', color: '#d94a6a' },
  potato: { name: 'Potato', seed: 'potato_seeds', produce: 'potato', seasons: ['spring'], stages: [1, 1, 2, 2], regrow: 0, yield: [1, 1], extra: 0.25, shape: 'root', leaf: '#4f9a44', color: '#c8a060' },
  strawberry: { name: 'Strawberry', seed: 'strawberry_seeds', produce: 'strawberry', seasons: ['spring'], stages: [1, 2, 2, 3], regrow: 4, yield: [1, 2], extra: 0.1, shape: 'bush', leaf: '#3f8f46', color: '#e0384a' },
  cabbage: { name: 'Cabbage', seed: 'cabbage_seeds', produce: 'cabbage', seasons: ['spring'], stages: [1, 2, 3, 4], regrow: 0, yield: [1, 1], extra: 0, shape: 'leafy', leaf: '#6fae4a', color: '#a8d878', giant: true },
  green_bean: { name: 'Green Bean', seed: 'green_bean_seeds', produce: 'green_bean', seasons: ['spring'], stages: [1, 2, 3, 4], regrow: 3, yield: [1, 1], extra: 0, shape: 'vine', leaf: '#4f9a44', color: '#7cc257' },
  // Summer
  tomato: { name: 'Tomato', seed: 'tomato_seeds', produce: 'tomato', seasons: ['summer'], stages: [2, 2, 2, 3], regrow: 4, yield: [1, 1], extra: 0.05, shape: 'vine', leaf: '#3f8f46', color: '#e04a3a' },
  corn: { name: 'Corn', seed: 'corn_seeds', produce: 'corn', seasons: ['summer', 'fall'], stages: [2, 3, 3, 4], regrow: 4, yield: [1, 1], extra: 0, shape: 'stalk', leaf: '#6aa84a', color: '#f2d04a' },
  melon: { name: 'Melon', seed: 'melon_seeds', produce: 'melon', seasons: ['summer'], stages: [1, 2, 3, 3, 3], regrow: 0, yield: [1, 1], extra: 0, shape: 'fruit', leaf: '#4f9a44', color: '#8ac85a', flesh: '#f27a7a', giant: true },
  blueberry: { name: 'Blueberry', seed: 'blueberry_seeds', produce: 'blueberry', seasons: ['summer'], stages: [1, 3, 3, 4], regrow: 4, yield: [3, 3], extra: 0.05, shape: 'bush', leaf: '#3a7f4a', color: '#4a6ad8' },
  hot_pepper: { name: 'Hot Pepper', seed: 'hot_pepper_seeds', produce: 'hot_pepper', seasons: ['summer'], stages: [1, 1, 1, 2], regrow: 3, yield: [1, 1], extra: 0.05, shape: 'bush', leaf: '#4f9a44', color: '#e8542a' },
  sunflower: { name: 'Sunflower', seed: 'sunflower_seeds', produce: 'sunflower', seasons: ['summer', 'fall'], stages: [1, 2, 3, 2], regrow: 0, yield: [1, 1], extra: 0, shape: 'flower', leaf: '#4f9a44', color: '#f3c83a' },
  // Fall
  pumpkin: { name: 'Pumpkin', seed: 'pumpkin_seeds', produce: 'pumpkin', seasons: ['fall'], stages: [1, 2, 3, 4, 3], regrow: 0, yield: [1, 1], extra: 0, shape: 'fruit', leaf: '#5a9a44', color: '#e8862a', giant: true },
  carrot: { name: 'Carrot', seed: 'carrot_seeds', produce: 'carrot', seasons: ['fall'], stages: [1, 1, 2, 2], regrow: 0, yield: [1, 1], extra: 0.1, shape: 'root', leaf: '#5fae4f', color: '#f08a2a' },
  eggplant: { name: 'Eggplant', seed: 'eggplant_seeds', produce: 'eggplant', seasons: ['fall'], stages: [1, 1, 1, 2], regrow: 5, yield: [1, 1], extra: 0.05, shape: 'bush', leaf: '#4a8a44', color: '#6a3a8a' },
  cranberry: { name: 'Cranberry', seed: 'cranberry_seeds', produce: 'cranberry', seasons: ['fall'], stages: [1, 2, 2, 2], regrow: 5, yield: [2, 2], extra: 0.1, shape: 'bush', leaf: '#4a7a3a', color: '#c8283a' },
  beet: { name: 'Beet', seed: 'beet_seeds', produce: 'beet', seasons: ['fall'], stages: [1, 1, 2, 2], regrow: 0, yield: [1, 1], extra: 0, shape: 'root', leaf: '#4f9a44', color: '#8a2a4a' },
  // Winter (Thistledown's cold-hardy varieties)
  frostpea: { name: 'Frostpea', seed: 'frostpea_seeds', produce: 'frostpea', seasons: ['winter'], stages: [1, 2, 2, 2], regrow: 3, yield: [1, 1], extra: 0.1, shape: 'vine', leaf: '#4a8a7a', color: '#9ad8e8' },
  winter_kale: { name: 'Winter Kale', seed: 'winter_kale_seeds', produce: 'winter_kale', seasons: ['winter'], stages: [1, 2, 3, 3], regrow: 0, yield: [1, 1], extra: 0, shape: 'leafy', leaf: '#3f7a6a', color: '#6aa89a' },
};

export const daysToMature = (crop) => crop.stages.reduce((a, b) => a + b, 0);
