export type Point = [number, number];

export interface Place {
  /** The section of the page it leads to. */
  id: string;
  label: string;
  /** Where the sign sits, in map pixels. */
  sign: Point;
  /** The tile a visitor stands on to look inside. */
  door: Point;
  /** What the page calls it. */
  title: string;
  building: BuildingName;
  /** The interior shown behind the work. Places without one are outdoors. */
  room?: 'store' | 'farmhouse' | 'archive' | 'carpenter' | 'lodge' | 'tavern';
  /** What the section stands on. */
  ground: 'grass' | 'meadow' | 'dirt' | 'stone' | 'wood';
}

/** Building art and its size in pixels. */
export const buildings = {
  store: [132, 105], smithy: [116, 105], solar: [84, 89], clinic: [100, 105], uni: [116, 105], red: [100, 89], stop: [34, 40], board: [32, 34], crop: [20, 34],
} as const;
export type BuildingName = keyof typeof buildings;

export interface Villager {
  name: string;
  /** Column in people.png and faces.png. */
  look: number;
  home: Point;
  lines: string[];
}

export const MAP = { width: 1152, height: 896, tile: 16, columns: 72, rows: 56 };
export const START: Point = [35, 30];

export const places: Place[] = [
  { id: 'thistledown-hollow', label: 'Thistledown Hollow', sign: [256, 800], door: [16, 48], title: 'Thistledown Hollow', building: 'crop', ground: 'dirt' },
  { id: 'bigasan-inventory', label: 'Bigasan', sign: [496, 190], door: [31, 16], title: 'Bigasan Inventory', building: 'store', room: 'store', ground: 'grass' },
  { id: 'fare-finder', label: 'Fare Finder', sign: [922, 424], door: [58, 30], title: 'Fare Finder', building: 'stop', ground: 'stone' },
  { id: 'solar-billing-dashboard', label: 'Solar Bill', sign: [808, 205], door: [49, 16], title: 'Solar Billing Dashboard', building: 'solar', room: 'farmhouse', ground: 'meadow' },
  { id: 'books', label: 'Picture books', sign: [336, 628], door: [20, 43], title: 'Picture books', building: 'clinic', room: 'lodge', ground: 'wood' },
  { id: 'content-work', label: 'AI studio', sign: [664, 190], door: [41, 16], title: 'AI images and video', building: 'smithy', room: 'archive', ground: 'stone' },
  { id: 'university', label: 'University', sign: [216, 175], door: [13, 15], title: 'University projects', building: 'uni', room: 'carpenter', ground: 'grass' },
  { id: 'experience', label: 'Experience', sign: [816, 620], door: [51, 42], title: 'Experience', building: 'red', room: 'tavern', ground: 'meadow' },
  { id: 'contact', label: 'Contact', sign: [480, 318], door: [30, 22], title: 'Contact', building: 'board', ground: 'stone' },
];

export const villagers: Villager[] = [
  { name: 'Odile', look: 1, home: [34, 18], lines: ['The rice store’s app counts half sacks too. Nobody argues with the numbers any more.', 'I run the general store. Look behind me if you want to see Bigasan.'] },
  { name: 'Corwin', look: 2, home: [55, 27], lines: ['Fare Finder watches the prices. I watch the river. We both wait for something to drop.', 'Those flights leave from Clark and Manila. I’ve only ever taken the barge.'] },
  { name: 'Dessa', look: 3, home: [46, 18], lines: ['Solar Bill checks tomorrow’s sky before it guesses. Sensible. So do I.', 'Press the night button. The village is better with the lamps lit.'] },
  { name: 'Lio', look: 4, home: [40, 24], lines: ['I’ve painted this river forty times. Rafhael describes a scene and asks an AI to paint it.', 'The Defender is my favourite picture book. The whole shelf is in the blue house.'] },
  { name: 'Pip', look: 5, home: [25, 45], lines: ['Everyone here was drawn in code. Even me!', 'The hens run away if you get close. I’ve tried.'] },
  { name: 'Ambrose', look: 6, home: [28, 26], lines: ['A letter for Rafhael? Use the board in the plaza. I’ll see that it gets there.', 'I’ve walked every path here. There are nine places to look inside.'] },
  { name: 'Mayor Aldous', look: 7, home: [17, 20], lines: ['Five-time Dean’s Lister, you know. I prepared a speech about it.', 'The university is just up this path. Do wipe your feet.'] },
];

export const hens: Point[] = [[30, 46], [33, 44], [12, 45]];
